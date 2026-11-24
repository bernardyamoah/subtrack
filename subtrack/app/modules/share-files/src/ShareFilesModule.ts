import { NativeModule, requireOptionalNativeModule } from 'expo';

declare class ShareFilesModule extends NativeModule {
  /**
   * Opens the system share sheet with every image at once (one ACTION_SEND_MULTIPLE intent). `uris` are local
   * `file://` paths in the app's cache or files directory. Resolves once the sheet is open.
   */
  shareImages(uris: string[], title: string): Promise<null>;
}

// Optional: null on the web and in a build without the module, so callers can fall back to expo-sharing.
export default requireOptionalNativeModule<ShareFilesModule>('ShareFiles');
