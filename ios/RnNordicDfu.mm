#import "RnNordicDfu.h"

#import <React/RCTConvert.h>
#import <React/RCTUtils.h>

#if __has_include("RnNordicDfu-Swift.h")
#import "RnNordicDfu-Swift.h"
#elif __has_include(<RnNordicDfu/RnNordicDfu-Swift.h>)
#import <RnNordicDfu/RnNordicDfu-Swift.h>
#endif

@implementation RnNordicDfu {
  BOOL _hasListeners;
  RCTPromiseResolveBlock _resolve;
  RCTPromiseRejectBlock _reject;
  BOOL _handlersReady;
}

RCT_EXPORT_MODULE()

+ (BOOL)requiresMainQueueSetup
{
  return YES;
}

- (NSArray<NSString *> *)supportedEvents
{
  return @[ @"DFUProgress", @"DFUStateChanged", @"DFUError" ];
}

- (void)startObserving
{
  _hasListeners = YES;
}

- (void)stopObserving
{
  _hasListeners = NO;
}

- (void)emit:(NSString *)name body:(NSDictionary *)body
{
  if (_hasListeners) {
    [self sendEventWithName:name body:body];
  }
}

- (void)setupHandlersIfNeeded
{
  if (_handlersReady) {
    return;
  }

  __weak __typeof(self) weakSelf = self;
  [[NordicDfuController shared]
    setHandlersOnState:^(NSString *state, NSString *message) {
      NSMutableDictionary *body = [@{ @"state": state ?: @"UNKNOWN" } mutableCopy];
      if (message.length > 0) {
        body[@"message"] = message;
      }
      [weakSelf emit:@"DFUStateChanged" body:body];
    }
    onProgress:^(double percent, double currentSpeed, double averageSpeed, NSInteger part, NSInteger partsTotal) {
      [weakSelf emit:@"DFUProgress" body:@{
        @"percent": @(percent),
        @"currentSpeed": @(currentSpeed),
        @"averageSpeed": @(averageSpeed),
        @"part": @(part),
        @"partsTotal": @(partsTotal)
      }];
    }
    onCompleted:^{
      __strong __typeof(weakSelf) strongSelf = weakSelf;
      if (strongSelf && strongSelf->_resolve) {
        strongSelf->_resolve(@"DFU_COMPLETED");
        strongSelf->_resolve = nil;
        strongSelf->_reject = nil;
      }
    }
    onFailed:^(NSString *message, NSInteger code) {
      __strong __typeof(weakSelf) strongSelf = weakSelf;
      NSDictionary *body = @{
        @"state": @"DFU_FAILED",
        @"message": message ?: @"DFU failed",
        @"code": @(code)
      };
      [strongSelf emit:@"DFUError" body:body];
      [strongSelf emit:@"DFUStateChanged" body:body];
      if (strongSelf && strongSelf->_reject) {
        strongSelf->_reject(@"DFU_FAILED", message ?: @"DFU failed", nil);
        strongSelf->_resolve = nil;
        strongSelf->_reject = nil;
      }
    }
    onAborted:^{
      __strong __typeof(weakSelf) strongSelf = weakSelf;
      if (strongSelf && strongSelf->_reject) {
        strongSelf->_reject(@"DFU_ABORTED", @"DFU aborted", nil);
        strongSelf->_resolve = nil;
        strongSelf->_reject = nil;
      }
    }];

  _handlersReady = YES;
}

- (void)startDfu:(NSDictionary *)options
         resolve:(RCTPromiseResolveBlock)resolve
          reject:(RCTPromiseRejectBlock)reject
{
  [self setupHandlersIfNeeded];

  NSString *deviceAddress = [RCTConvert NSString:options[@"deviceAddress"]];
  NSString *filePath = [RCTConvert NSString:options[@"filePath"]];

  if (deviceAddress.length == 0 || filePath.length == 0) {
    reject(@"DFU_INVALID_OPTIONS", @"deviceAddress and filePath are required", nil);
    return;
  }

  if (_resolve != nil) {
    reject(@"DFU_IN_PROGRESS", @"A DFU update is already running", nil);
    return;
  }

  _resolve = [resolve copy];
  _reject = [reject copy];

  NSError *error = nil;
  BOOL started = [[NordicDfuController shared] startWithDeviceAddress:deviceAddress
                                                             filePath:filePath
                                                                error:&error];
  if (!started) {
    _resolve = nil;
    _reject = nil;
    reject(@"DFU_START_FAILED", error.localizedDescription ?: @"Failed to start DFU", error);
  }
}

- (void)abortDfu:(RCTPromiseResolveBlock)resolve
          reject:(RCTPromiseRejectBlock)reject
{
  BOOL aborted = [[NordicDfuController shared] abort];
  resolve(@(aborted));
}

- (void)addListener:(NSString *)eventName
{
}

- (void)removeListeners:(double)count
{
}

#ifdef RCT_NEW_ARCH_ENABLED
- (std::shared_ptr<facebook::react::TurboModule>)getTurboModule:
  (const facebook::react::ObjCTurboModule::InitParams &)params
{
  return std::make_shared<facebook::react::NativeRnNordicDfuSpecJSI>(params);
}
#endif

@end
