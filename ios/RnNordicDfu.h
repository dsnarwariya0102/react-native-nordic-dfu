#import <React/RCTEventEmitter.h>

#ifdef RCT_NEW_ARCH_ENABLED
#import "generated/RNRnNordicDfuSpec/RNRnNordicDfuSpec.h"
#endif

@interface RnNordicDfu : RCTEventEmitter
#ifdef RCT_NEW_ARCH_ENABLED
  <NativeRnNordicDfuSpec>
#endif

@end
