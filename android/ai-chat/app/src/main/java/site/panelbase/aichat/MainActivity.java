package site.panelbase.aichat;

import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.os.Debug;
import android.os.SystemClock;
import android.util.AtomicFile;
import android.webkit.*;
import org.json.*;
import java.io.*;
import java.nio.charset.StandardCharsets;
import java.util.*;
import java.util.concurrent.*;

/** Trusted bundled UI only. No socket, URL fetcher, shell, arbitrary path or runtime code import. */
public final class MainActivity extends Activity {
    private static final String ORIGIN="https://panel.invalid";
    private static final int MODEL=10, EXPORT=11, RESTORE=12, LIMIT=32*1024*1024;
    private static final ExecutorService io=Executors.newSingleThreadExecutor();
    private static final ExecutorService inference=Executors.newSingleThreadExecutor();
    private WebView web;
    private AtomicFile stateFile, modelIndex;
    private volatile boolean active=true;
    private volatile boolean foreground=false;
    private static volatile boolean generating=false;
    private static String loadedModel="";
    private Integer pickerId;
    private int pickerType;
    private JSONObject exportState;
    private static final Object modelLock=new Object();

    @Override public void onCreate(Bundle saved) {
        super.onCreate(saved);
        stateFile=new AtomicFile(new File(getFilesDir(),"conversation.json"));
        modelIndex=new AtomicFile(new File(getFilesDir(),"models.json"));
        web=new WebView(this);setContentView(web);
        web.setOnApplyWindowInsetsListener((view,insets)->{view.setPadding(insets.getSystemWindowInsetLeft(),insets.getSystemWindowInsetTop(),insets.getSystemWindowInsetRight(),insets.getSystemWindowInsetBottom());return insets.consumeSystemWindowInsets();});
        WebView.setWebContentsDebuggingEnabled(BuildConfig.DEBUG);
        WebSettings settings=web.getSettings();settings.setJavaScriptEnabled(true);settings.setDomStorageEnabled(false);
        settings.setAllowFileAccess(false);settings.setAllowContentAccess(false);settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        web.setWebChromeClient(new WebChromeClient());
        web.setWebViewClient(new WebViewClient(){
            @Override public boolean shouldOverrideUrlLoading(WebView view,WebResourceRequest req){return true;}
            @Override public WebResourceResponse shouldInterceptRequest(WebView view,WebResourceRequest req){
                Uri uri=req.getUrl();
                try {
                    if(!"GET".equals(req.getMethod()) || !ORIGIN.equals(uri.getScheme()+"://"+uri.getAuthority()))throw new IOException("Blocked origin");
                    String path=uri.getPath();if(path==null || !path.matches("/[A-Za-z0-9_./-]+") || path.contains(".."))throw new IOException("Invalid asset path");
                    String mime=path.endsWith(".js")?"text/javascript":path.endsWith(".css")?"text/css":path.endsWith(".html")?"text/html":"application/octet-stream";
                    Map<String,String> headers=new HashMap<>();headers.put("Cache-Control","no-store");headers.put("X-Content-Type-Options","nosniff");
                    return new WebResourceResponse(mime,"UTF-8",200,"OK",headers,getAssets().open("ui"+path));
                }catch(Exception e){return new WebResourceResponse("text/plain","UTF-8",403,"Blocked",Collections.emptyMap(),new ByteArrayInputStream(new byte[0]));}
            }
        });
        web.addJavascriptInterface(new Bridge(),"PanelAI");web.loadUrl(ORIGIN+"/ai-chat.html");
    }
    private JSONObject read(AtomicFile file) throws Exception {
        if(!file.getBaseFile().exists() && !new File(file.getBaseFile()+".bak").exists())return null;
        try(InputStream in=file.openRead()){return new JSONObject(new String(bounded(in,LIMIT),StandardCharsets.UTF_8));}
    }
    private void write(AtomicFile file,JSONObject value) throws Exception {
        byte[] bytes=value.toString().getBytes(StandardCharsets.UTF_8);if(bytes.length>LIMIT)throw new IOException("Local state exceeds 32 MiB; export your history");
        FileOutputStream out=null;
        try {out=file.startWrite();out.write(bytes);file.finishWrite(out);}catch(Exception e){if(out!=null)file.failWrite(out);throw e;}
    }
    private byte[] bounded(InputStream in,int limit) throws Exception {
        ByteArrayOutputStream out=new ByteArrayOutputStream();byte[] buffer=new byte[8192];int n;
        while((n=in.read(buffer))!=-1){if(out.size()+n>limit)throw new IOException("File exceeds size limit");out.write(buffer,0,n);}return out.toByteArray();
    }
    private JSONObject models() throws Exception {
        synchronized(modelLock){JSONObject value=read(modelIndex);return value==null?new JSONObject().put("models",new JSONArray()).put("selected",""):value;}
    }
    private void reply(int id,Object value,Exception error) {
        if(!active)return;
        Object result=error==null?(value==null?JSONObject.NULL:value):error.getMessage();
        String encoded=result instanceof String?JSONObject.quote((String)result):result.toString();
        runOnUiThread(()->{if(active)web.evaluateJavascript("window.aicReply&&window.aicReply("+id+","+(error==null)+","+encoded+")",null);});
    }
    private final class Bridge {
        @JavascriptInterface public void cancel(){Inference.cancel();}
        @JavascriptInterface public void request(String raw) {
            if(!active || raw.length()>LIMIT)return;
            try {
                JSONObject request=new JSONObject(raw);int id=request.getInt("id");String op=request.getString("op");JSONObject p=request.getJSONObject("payload");
                if(op.equals("infer")) {
                    synchronized(modelLock){if(!foreground){reply(id,null,new IOException("App is backgrounded; retry when open"));return;}if(generating){reply(id,null,new Exception("Inference already active"));return;}generating=true;Inference.prepare();}
                    inference.execute(()->{try{reply(id,generate(p),null);}catch(Exception e){reply(id,null,e);}finally{generating=false;}});return;
                }
                io.execute(()->{try {
                    switch(op){
                        case "load":reply(id,read(stateFile),null);break;
                        case "save": {
                            JSONObject previous=read(stateFile), next=p.getJSONObject("state");long expected=p.getLong("expected");
                            if((previous==null?0:previous.getLong("revision"))!=expected || next.getLong("revision")!=expected+1 || next.getInt("schema")!=1)throw new IOException("State revision conflict; no data overwritten");
                            write(stateFile,next);reply(id,true,null);break;
                        }
                        case "models":reply(id,models(),null);break;
                        case "selectModel": {
                            synchronized(modelLock){if(generating)throw new IOException("Cancel inference first");JSONObject index=models();String selected=p.getString("id");boolean found=selected.isEmpty();JSONArray list=index.getJSONArray("models");for(int i=0;i<list.length();i++)if(list.getJSONObject(i).getString("id").equals(selected))found=true;if(!found)throw new IOException("Model not found");index.put("selected",selected);write(modelIndex,index);inference.submit(()->{Inference.release();loadedModel="";}).get();}
                            reply(id,true,null);break;
                        }
                        case "importModel":case "restore":case "backup":
                            runOnUiThread(()->{try{openPicker(id,op,p);}catch(Exception e){reply(id,null,e);}});break;
                        default:throw new IOException("Unsupported host operation");
                    }
                }catch(Exception e){reply(id,null,e);}});
            }catch(Exception ignored){/* malformed transport has no trusted response ID */}
        }
    }
    private JSONObject generate(JSONObject p) throws Exception {
        String selected=models().getString("selected");if(selected.isEmpty())throw new IOException("Import and select a GGUF model in Model & settings");
        if(!selected.matches("[a-f0-9-]{36}"))throw new IOException("Invalid model identity");
        long started=SystemClock.elapsedRealtime();
        if(!selected.equals(loadedModel)){Inference.load(new File(getFilesDir(),selected+".gguf").getPath());loadedModel=selected;}
        JSONArray messages=p.getJSONArray("messages");if(messages.length()>16)throw new IOException("Too many messages");
        String[] roles=new String[messages.length()],content=new String[messages.length()];
        for(int i=0;i<roles.length;i++){JSONObject m=messages.getJSONObject(i);roles[i]=m.getString("role");content[i]=m.getString("content");if(!Arrays.asList("system","user","assistant").contains(roles[i]))throw new IOException("Invalid role");}
        JSONObject s=p.getJSONObject("settings");byte[] response=Inference.generate(roles,content,s.getInt("context"),s.getInt("threads"),s.getInt("maxTokens"));
        return new JSONObject().put("text",new String(response,StandardCharsets.UTF_8)).put("metrics",new JSONObject().put("elapsedMs",SystemClock.elapsedRealtime()-started).put("nativeHeapBytes",Debug.getNativeHeapAllocatedSize()).put("modelId",selected));
    }
    private void openPicker(int id,String op,JSONObject payload) throws Exception {
        if(pickerId!=null)throw new IOException("Another file picker is open");
        if(generating)throw new IOException("Cancel inference before file operations");
        pickerId=id;pickerType=op.equals("importModel")?MODEL:op.equals("backup")?EXPORT:RESTORE;
        Intent intent=new Intent(pickerType==EXPORT?Intent.ACTION_CREATE_DOCUMENT:Intent.ACTION_OPEN_DOCUMENT);intent.addCategory(Intent.CATEGORY_OPENABLE);intent.setType(pickerType==MODEL?"*/*":"application/json");
        if(pickerType==EXPORT){exportState=payload.getJSONObject("state");intent.putExtra(Intent.EXTRA_TITLE,"ai-chat-backup-"+System.currentTimeMillis()+".json");}
        try{startActivityForResult(intent,pickerType);}catch(Exception e){pickerId=null;throw e;}
    }
    @Override protected void onActivityResult(int code,int result,Intent data) {
        super.onActivityResult(code,result,data);if(pickerId==null)return;int id=pickerId;pickerId=null;
        if(result!=RESULT_OK || data==null || data.getData()==null){reply(id,null,new IOException("File selection cancelled"));return;}
        Uri uri=data.getData();JSONObject backup=exportState;exportState=null;
        io.execute(()->{try {
            if(code==MODEL)reply(id,importModel(uri),null);
            else if(code==EXPORT){try(OutputStream out=getContentResolver().openOutputStream(uri,"wt")){if(out==null)throw new IOException("Cannot open backup destination");out.write(backup.toString().getBytes(StandardCharsets.UTF_8));}reply(id,true,null);}
            else if(code==RESTORE){try(InputStream in=getContentResolver().openInputStream(uri)){if(in==null)throw new IOException("Cannot open backup");reply(id,new JSONObject(new String(bounded(in,LIMIT),StandardCharsets.UTF_8)),null);}}
        }catch(Exception e){reply(id,null,e);}});
    }
    private JSONObject importModel(Uri uri) throws Exception {
        String id=UUID.randomUUID().toString();File target=new File(getFilesDir(),id+".gguf"), temp=new File(getFilesDir(),id+".importing");long total=0;
        String name="Imported GGUF";
        try(android.database.Cursor cursor=getContentResolver().query(uri,new String[]{android.provider.OpenableColumns.DISPLAY_NAME},null,null,null)){if(cursor!=null && cursor.moveToFirst())name=cursor.getString(0);}
        try(InputStream in=getContentResolver().openInputStream(uri);FileOutputStream out=new FileOutputStream(temp)) {
            if(in==null)throw new IOException("Cannot open model");byte[] magic=new byte[4];if(in.read(magic)!=4 || !Arrays.equals(magic,new byte[]{'G','G','U','F'}))throw new IOException("Not a GGUF model");out.write(magic);total=4;
            byte[] buffer=new byte[1024*1024];int n;
            while((n=in.read(buffer))!=-1){total+=n;if(total>3L*1024*1024*1024 || getFilesDir().getUsableSpace()<32L*1024*1024)throw new IOException("Model too large or storage full");out.write(buffer,0,n);}out.getFD().sync();
            if(total<1024*1024)throw new IOException("Model file is too small");
        }catch(Exception e){temp.delete();throw e;}
        if(!temp.renameTo(target))throw new IOException("Cannot commit model import");
        try{synchronized(modelLock){JSONObject index=models();index.getJSONArray("models").put(new JSONObject().put("id",id).put("name",name).put("bytes",total));index.put("selected",id);write(modelIndex,index);}}catch(Exception e){target.delete();throw e;}
        return models();
    }
    @Override protected void onResume(){super.onResume();synchronized(modelLock){foreground=true;}}
    @Override protected void onStop(){synchronized(modelLock){foreground=false;Inference.cancel();}super.onStop();inference.execute(()->{Inference.release();loadedModel="";});}
    @Override protected void onDestroy(){active=false;Inference.cancel();inference.execute(()->{Inference.release();loadedModel="";});web.removeJavascriptInterface("PanelAI");web.destroy();super.onDestroy();}
}
