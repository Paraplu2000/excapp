// Mock for stream-chat-expo's video thumbnail native module.
// The real module requires a custom native build; since we don't use video thumbnails
// this no-op replacement prevents the app from crashing in Expo Go.
Object.defineProperty(exports, '__esModule', { value: true });
exports.default = null;
