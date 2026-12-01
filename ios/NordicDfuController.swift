import Foundation
import NordicDFU

@objc(NordicDfuController)
public class NordicDfuController: NSObject {
  @objc public static let shared = NordicDfuController()

  private var controller: DFUServiceController?

  private var onState: ((String, String?) -> Void)?
  private var onProgress: ((Double, Double, Double, Int, Int) -> Void)?
  private var onCompleted: (() -> Void)?
  private var onFailed: ((String, Int) -> Void)?
  private var onAborted: (() -> Void)?

  @objc public func setHandlers(
    onState: @escaping (String, String?) -> Void,
    onProgress: @escaping (Double, Double, Double, Int, Int) -> Void,
    onCompleted: @escaping () -> Void,
    onFailed: @escaping (String, Int) -> Void,
    onAborted: @escaping () -> Void
  ) {
    self.onState = onState
    self.onProgress = onProgress
    self.onCompleted = onCompleted
    self.onFailed = onFailed
    self.onAborted = onAborted
  }

  @objc public func start(
    deviceAddress: String,
    filePath: String,
    error: NSErrorPointer
  ) -> Bool {
    do {
      let url = Self.normalizeFileURL(filePath)
      guard FileManager.default.fileExists(atPath: url.path) else {
        error?.pointee = NSError(
          domain: "RnNordicDfu",
          code: 1000,
          userInfo: [NSLocalizedDescriptionKey: "Firmware file not found at \(url.path)"]
        )
        return false
      }

      guard let uuid = UUID(uuidString: deviceAddress) else {
        error?.pointee = NSError(
          domain: "RnNordicDfu",
          code: 1001,
          userInfo: [
            NSLocalizedDescriptionKey:
              "Invalid iOS deviceAddress. Pass CBPeripheral.identifier UUID string."
          ]
        )
        return false
      }

      let firmware = try DFUFirmware(urlToZipFile: url)
      let initiator = DFUServiceInitiator(
        queue: DispatchQueue(label: "com.rnnordicdfu.queue", qos: .userInitiated)
      ).with(firmware: firmware)

      initiator.delegate = self
      initiator.progressDelegate = self
      initiator.enableUnsafeExperimentalButtonlessServiceInSecureDfu = true

      onState?("DFU_PROCESS_STARTING", "Starting Nordic Secure DFU")
      controller = initiator.start(targetWithIdentifier: uuid)

      if controller == nil {
        error?.pointee = NSError(
          domain: "RnNordicDfu",
          code: 1003,
          userInfo: [NSLocalizedDescriptionKey: "Failed to create DFU controller"]
        )
        return false
      }

      onState?("DFU_UPLOAD_STARTING", nil)
      return true
    } catch let err as NSError {
      error?.pointee = err
      return false
    } catch {
      error?.pointee = NSError(
        domain: "RnNordicDfu",
        code: 1002,
        userInfo: [NSLocalizedDescriptionKey: error.localizedDescription]
      )
      return false
    }
  }

  @objc public func abort() -> Bool {
    guard let controller, controller.aborted == false else {
      return false
    }
    _ = controller.abort()
    return true
  }

  private static func normalizeFileURL(_ path: String) -> URL {
    if path.hasPrefix("file://"), let url = URL(string: path) {
      return url
    }
    return URL(fileURLWithPath: path)
  }
}

extension NordicDfuController: DFUServiceDelegate {
  public func dfuStateDidChange(to state: DFUState) {
    switch state {
    case .connecting:
      onState?("DEVICE_CONNECTING", nil)
    case .starting:
      onState?("DFU_PROCESS_STARTING", nil)
    case .enablingDfuMode:
      onState?("ENABLING_DFU_MODE", nil)
    case .uploading:
      onState?("DFU_UPLOAD_STARTING", nil)
    case .validating:
      onState?("DFU_UPLOAD_FINISHED", "Validating firmware")
    case .disconnecting:
      onState?("DEVICE_DISCONNECTING", nil)
    case .completed:
      onState?("DFU_COMPLETED", "OTA update completed")
      onCompleted?()
    case .aborted:
      onState?("DFU_ABORTED", "OTA update aborted")
      onAborted?()
    @unknown default:
      onState?("UNKNOWN", nil)
    }
  }

  public func dfuError(_ error: DFUError, didOccurWithMessage message: String) {
    onState?("DFU_FAILED", message)
    onFailed?(message, error.rawValue)
  }
}

extension NordicDfuController: DFUProgressDelegate {
  public func dfuProgressDidChange(
    for part: Int,
    outOf totalParts: Int,
    to progress: Int,
    currentSpeed bytesPerSecond: Double,
    avgSpeed avgBytesPerSecond: Double
  ) {
    onProgress?(
      Double(progress),
      bytesPerSecond,
      avgBytesPerSecond,
      part,
      totalParts
    )
    onState?("DFU_UPLOAD_PROGRESS", "Uploading \(progress)%")
  }
}
