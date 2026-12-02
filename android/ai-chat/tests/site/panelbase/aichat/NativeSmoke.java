package site.panelbase.aichat;
import java.nio.charset.StandardCharsets;

/** Real-model JNI smoke test on a configured Linux host. Not Android/device acceptance. */
public final class NativeSmoke {
    public static void main(String[] args) {
        long started=System.nanoTime();Inference.prepare();Inference.load(args[0]);
        byte[] result=Inference.generate(new String[]{"system","user"},new String[]{"Converse naturally and briefly.","Hello. What is one interesting question about creativity?"},2048,4,128);
        String text=new String(result,StandardCharsets.UTF_8);
        if(text.trim().isEmpty())throw new AssertionError("Empty real-model response");
        System.out.println("REAL MODEL RESPONSE: "+text);
        System.out.println("HOST load+reply milliseconds: "+(System.nanoTime()-started)/1000000);
        Inference.prepare();Inference.cancel();
        try {Inference.generate(new String[]{"user"},new String[]{"cancel probe"},2048,4,64);throw new AssertionError("Cancellation lost");}
        catch(IllegalStateException expected){if(!expected.getMessage().contains("Cancelled"))throw expected;}
        Inference.release();System.out.println("JNI real-model generation and pre-decode cancellation passed");
    }
}
