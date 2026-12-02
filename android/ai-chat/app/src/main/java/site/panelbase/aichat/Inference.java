package site.panelbase.aichat;

final class Inference {
    static { System.loadLibrary("panel_ai"); }
    static native void load(String path);
    static native byte[] generate(String[] roles, String[] messages, int context, int threads, int maxTokens);
    static native void cancel();
    static native void prepare();
    static native void release();
}
