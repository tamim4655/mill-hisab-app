package com.tamim.millhisab;

import android.app.Activity;
import android.app.AlarmManager;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Intent;
import android.content.Context;
import android.Manifest;
import android.app.DownloadManager;
import android.content.ContentValues;
import android.content.SharedPreferences;
import android.net.Uri;
import android.os.Environment;
import android.provider.MediaStore;
import android.speech.RecognitionListener;
import android.speech.RecognizerIntent;
import android.speech.SpeechRecognizer;
import android.util.Base64;
import android.webkit.URLUtil;
import android.webkit.ValueCallback;
import android.widget.Toast;
import java.io.OutputStream;
import java.util.ArrayList;
import android.content.pm.PackageManager;
import android.os.Build;
import android.os.Bundle;
import java.util.Calendar;
import android.print.PrintAttributes;
import android.print.PrintDocumentAdapter;
import android.print.PrintManager;
import android.webkit.JavascriptInterface;
import android.webkit.WebChromeClient;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.view.WindowManager;
import androidx.biometric.BiometricPrompt;
import androidx.biometric.BiometricManager;
import androidx.fragment.app.FragmentActivity;
import androidx.core.content.ContextCompat;
import java.util.concurrent.Executor;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.ByteArrayOutputStream;
import java.text.SimpleDateFormat;
import java.util.Arrays;
import java.util.Date;
import java.util.Locale;

public class MainActivity extends FragmentActivity {
    private WebView webView;
    private static final int REQUEST_NOTIFICATIONS = 8102;
    private static final int REQUEST_RECORD_AUDIO = 8104;
    private static final int REQUEST_FILE_CHOOSER = 8105;
    private ValueCallback<Uri[]> fileChooserCallback;
    private SpeechRecognizer speechRecognizer;
    private boolean voiceStartPending = false;
    private static final String CHANNEL_ID = "mill_hisab_due_reminders";
    private String pendingTitle;
    private String pendingMessage;

    private class AppBridge {
        @JavascriptInterface
        public void shareText(String title, String text) {
            runOnUiThread(() -> {
                Intent send = new Intent(Intent.ACTION_SEND);
                send.setType("text/plain");
                send.putExtra(Intent.EXTRA_SUBJECT, title == null ? "মিল হিসাব" : title);
                send.putExtra(Intent.EXTRA_TEXT, text == null ? "" : text);
                startActivity(Intent.createChooser(send, "শেয়ার করুন"));
            });
        }

        @JavascriptInterface
        public void requestNotificationPermission() {
            runOnUiThread(() -> ensureNotificationPermission());
        }

        @JavascriptInterface
        public void showDueReminder(String title, String message) {
            runOnUiThread(() -> {
                pendingTitle = title;
                pendingMessage = message;
                ensureNotificationPermission();
                if (Build.VERSION.SDK_INT < 33 ||
                        checkSelfPermission("android.permission.POST_NOTIFICATIONS") == PackageManager.PERMISSION_GRANTED) {
                    postDueNotification(pendingTitle, pendingMessage);
                    pendingTitle = null;
                    pendingMessage = null;
                }
            });
        }

        @JavascriptInterface
        public void updateDueReminder(boolean hasDue, String message) {
            getSharedPreferences("mill_hisab_reminders", MODE_PRIVATE).edit()
                    .putBoolean("has_due", hasDue)
                    .putString("due_message", message == null ? "বকেয়া হিসাব দেখে নিন।" : message)
                    .apply();
        }

        @JavascriptInterface
        public void scheduleDailyReminder(int hour, int minute) {
            runOnUiThread(() -> scheduleReminder(hour, minute));
        }

        @JavascriptInterface
        public void cancelDailyReminder() {
            runOnUiThread(() -> cancelReminder());
        }

        @JavascriptInterface
        public synchronized void saveAutoBackup(String json) {
            if (json == null || json.length() == 0 || json.length() > 10 * 1024 * 1024) return;
            File dir = new File(getFilesDir(), "auto-backups");
            if (!dir.exists() && !dir.mkdirs()) return;
            String day = new SimpleDateFormat("yyyy-MM-dd", Locale.US).format(new Date());
            File target = new File(dir, "backup-" + day + ".json");
            File temp = new File(dir, target.getName() + ".tmp");
            try {
                FileOutputStream out = new FileOutputStream(temp);
                out.write(json.getBytes("UTF-8")); out.flush(); out.close();
                if (target.exists()) target.delete();
                if (!temp.renameTo(target)) {
                    FileOutputStream fallback = new FileOutputStream(target);
                    fallback.write(json.getBytes("UTF-8")); fallback.flush(); fallback.close(); temp.delete();
                }
                File[] backups = dir.listFiles((folder, name) -> name.startsWith("backup-") && name.endsWith(".json"));
                if (backups != null) {
                    Arrays.sort(backups, (a, b) -> Long.compare(b.lastModified(), a.lastModified()));
                    for (int i = 30; i < backups.length; i++) backups[i].delete();
                }
            } catch (Exception ignored) { temp.delete(); }
        }

        @JavascriptInterface
        public String getLatestAutoBackup() {
            File dir = new File(getFilesDir(), "auto-backups");
            File[] backups = dir.listFiles((folder, name) -> name.startsWith("backup-") && name.endsWith(".json"));
            if (backups == null || backups.length == 0) return "";
            Arrays.sort(backups, (a, b) -> Long.compare(b.lastModified(), a.lastModified()));
            try {
                FileInputStream in = new FileInputStream(backups[0]);
                ByteArrayOutputStream out = new ByteArrayOutputStream();
                byte[] buffer = new byte[8192]; int count;
                while ((count = in.read(buffer)) != -1) out.write(buffer, 0, count);
                in.close(); return out.toString("UTF-8");
            } catch (Exception ignored) { return ""; }
        }

        @JavascriptInterface
        public String getAutoBackupInfo() {
            File dir = new File(getFilesDir(), "auto-backups");
            File[] backups = dir.listFiles((folder, name) -> name.startsWith("backup-") && name.endsWith(".json"));
            if (backups == null || backups.length == 0) return "";
            Arrays.sort(backups, (a, b) -> Long.compare(b.lastModified(), a.lastModified()));
            return new SimpleDateFormat("dd-MM-yyyy HH:mm", Locale.getDefault()).format(new Date(backups[0].lastModified()));
        }

        @JavascriptInterface
        public void authenticateBiometric() {
            runOnUiThread(() -> startBiometricPrompt());
        }
    }

    private class PrintBridge {
        @JavascriptInterface
        public void printPage(final String jobName) {
            runOnUiThread(() -> {
                if (webView == null) return;
                PrintManager printManager = (PrintManager) getSystemService(PRINT_SERVICE);
                if (printManager == null) return;
                String safeName = (jobName == null || jobName.trim().isEmpty()) ? "মিল হিসাব" : jobName;
                PrintDocumentAdapter adapter = webView.createPrintDocumentAdapter(safeName);
                PrintAttributes attributes = new PrintAttributes.Builder()
                        .setMediaSize(PrintAttributes.MediaSize.ISO_A4)
                        .setResolution(new PrintAttributes.Resolution("pdf", "pdf", 300, 300))
                        .setMinMargins(PrintAttributes.Margins.NO_MARGINS)
                        .build();
                printManager.print(safeName, adapter, attributes);
            });
        }
    }

    private class VoiceBridge {
        @JavascriptInterface
        public void startListening() {
            runOnUiThread(() -> startVoiceRecognition());
        }

        @JavascriptInterface
        public void stopListening() {
            runOnUiThread(() -> stopVoiceRecognition());
        }
    }

    private class DownloadBridge {
        @JavascriptInterface
        public void saveFile(String base64, String filename, String mime) {
            String safeName = (filename == null || filename.trim().isEmpty()) ? "meal-hisab-download" : filename;
            String safeMime = (mime == null || mime.trim().isEmpty()) ? "application/octet-stream" : mime;
            try {
                byte[] bytes = Base64.decode(base64 == null ? "" : base64, Base64.DEFAULT);
                boolean ok = false;
                if (Build.VERSION.SDK_INT >= 29) {
                    ContentValues values = new ContentValues();
                    values.put(MediaStore.MediaColumns.DISPLAY_NAME, safeName);
                    values.put(MediaStore.MediaColumns.MIME_TYPE, safeMime);
                    values.put(MediaStore.MediaColumns.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS);
                    Uri uri = getContentResolver().insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, values);
                    if (uri != null) {
                        OutputStream out = getContentResolver().openOutputStream(uri);
                        if (out != null) { out.write(bytes); out.flush(); out.close(); ok = true; }
                    }
                } else {
                    File dir = Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOWNLOADS);
                    if (dir != null) {
                        if (!dir.exists()) dir.mkdirs();
                        File target = new File(dir, safeName);
                        FileOutputStream out = new FileOutputStream(target);
                        out.write(bytes); out.flush(); out.close(); ok = true;
                    }
                }
                final boolean done = ok;
                runOnUiThread(() -> Toast.makeText(MainActivity.this,
                        done ? "ফাইল সংরক্ষণ হয়েছে: " + safeName : "ফাইল সংরক্ষণ হয়নি",
                        Toast.LENGTH_LONG).show());
            } catch (Exception e) {
                runOnUiThread(() -> Toast.makeText(MainActivity.this, "ফাইল সংরক্ষণ হয়নি", Toast.LENGTH_LONG).show());
            }
        }
    }

    private void startVoiceRecognition() {
        if (checkSelfPermission(Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED) {
            voiceStartPending = true;
            requestPermissions(new String[]{Manifest.permission.RECORD_AUDIO}, REQUEST_RECORD_AUDIO);
            return;
        }
        if (speechRecognizer == null) {
            speechRecognizer = SpeechRecognizer.createSpeechRecognizer(this);
            speechRecognizer.setRecognitionListener(new RecognitionListener() {
                @Override public void onReadyForSpeech(Bundle params) {}
                @Override public void onBeginningOfSpeech() {}
                @Override public void onRmsChanged(float rmsdB) {}
                @Override public void onBufferReceived(byte[] buffer) {}
                @Override public void onEndOfSpeech() {}
                @Override public void onPartialResults(Bundle partialResults) {}
                @Override public void onEvent(int eventType, Bundle params) {}
                @Override public void onResults(Bundle results) {
                    ArrayList<String> list = results.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION);
                    String text = (list != null && !list.isEmpty()) ? list.get(0) : "";
                    callVoiceResult(text);
                }
                @Override public void onError(int error) {
                    String code;
                    switch (error) {
                        case SpeechRecognizer.ERROR_NO_MATCH: code = "ERROR_NO_MATCH"; break;
                        case SpeechRecognizer.ERROR_SPEECH_TIMEOUT: code = "ERROR_SPEECH_TIMEOUT"; break;
                        case SpeechRecognizer.ERROR_INSUFFICIENT_PERMISSIONS: code = "ERROR_INSUFFICIENT_PERMISSIONS"; break;
                        case SpeechRecognizer.ERROR_NETWORK: code = "ERROR_NETWORK"; break;
                        case SpeechRecognizer.ERROR_NETWORK_TIMEOUT: code = "ERROR_NETWORK_TIMEOUT"; break;
                        case SpeechRecognizer.ERROR_SERVER: code = "ERROR_SERVER"; break;
                        case SpeechRecognizer.ERROR_RECOGNIZER_BUSY: code = "ERROR_RECOGNIZER_BUSY"; break;
                        case SpeechRecognizer.ERROR_AUDIO: code = "ERROR_AUDIO"; break;
                        default: code = "ERROR_CLIENT"; break;
                    }
                    callVoiceError(code);
                }
            });
        }
        Intent intent = new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH);
        intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM);
        intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE, "bn-BD");
        intent.putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 1);
        try { speechRecognizer.startListening(intent); }
        catch (Exception e) { callVoiceError("ERROR_CLIENT"); }
    }

    private void stopVoiceRecognition() {
        if (speechRecognizer != null) {
            try { speechRecognizer.stopListening(); } catch (Exception ignored) { }
            try { speechRecognizer.cancel(); } catch (Exception ignored) { }
            try { speechRecognizer.destroy(); } catch (Exception ignored) { }
            speechRecognizer = null;
        }
    }

    private String jsString(String s) {
        if (s == null) return "";
        return s.replace("\\", "\\\\").replace("\"", "\\\"").replace("\n", " ").replace("\r", " ");
    }

    private void callVoiceResult(String text) {
        if (webView == null) return;
        webView.post(() -> webView.evaluateJavascript("window.__voiceResult && window.__voiceResult(\"" + jsString(text) + "\")", null));
    }

    private void callVoiceError(String code) {
        if (webView == null) return;
        webView.post(() -> webView.evaluateJavascript("window.__voiceError && window.__voiceError(\"" + code + "\")", null));
    }

    private void scheduleReminder(int hour, int minute) {
        SharedPreferences p = getSharedPreferences("mill_hisab_reminders", MODE_PRIVATE);
        p.edit().putBoolean("enabled", true).putInt("hour", Math.max(0, Math.min(23, hour)))
                .putInt("minute", Math.max(0, Math.min(59, minute))).apply();
        AlarmManager alarm = (AlarmManager) getSystemService(ALARM_SERVICE);
        Intent intent = new Intent(this, DueReminderReceiver.class).setAction(DueReminderReceiver.ACTION_DAILY_REMINDER);
        PendingIntent pending = PendingIntent.getBroadcast(this, 8103, intent,
                PendingIntent.FLAG_UPDATE_CURRENT | (Build.VERSION.SDK_INT >= 23 ? PendingIntent.FLAG_IMMUTABLE : 0));
        Calendar when = Calendar.getInstance();
        when.set(Calendar.HOUR_OF_DAY, Math.max(0, Math.min(23, hour)));
        when.set(Calendar.MINUTE, Math.max(0, Math.min(59, minute)));
        when.set(Calendar.SECOND, 0);
        when.set(Calendar.MILLISECOND, 0);
        if (when.getTimeInMillis() <= System.currentTimeMillis()) when.add(Calendar.DAY_OF_YEAR, 1);
        if (alarm != null) alarm.setInexactRepeating(AlarmManager.RTC_WAKEUP, when.getTimeInMillis(), AlarmManager.INTERVAL_DAY, pending);
    }

    private void cancelReminder() {
        getSharedPreferences("mill_hisab_reminders", MODE_PRIVATE).edit().putBoolean("enabled", false).apply();
        AlarmManager alarm = (AlarmManager) getSystemService(ALARM_SERVICE);
        Intent intent = new Intent(this, DueReminderReceiver.class).setAction(DueReminderReceiver.ACTION_DAILY_REMINDER);
        PendingIntent pending = PendingIntent.getBroadcast(this, 8103, intent,
                PendingIntent.FLAG_UPDATE_CURRENT | (Build.VERSION.SDK_INT >= 23 ? PendingIntent.FLAG_IMMUTABLE : 0));
        if (alarm != null) alarm.cancel(pending);
        pending.cancel();
    }

    private void restoreReminderSchedule() {
        SharedPreferences p = getSharedPreferences("mill_hisab_reminders", MODE_PRIVATE);
        if (p.getBoolean("enabled", false)) scheduleReminder(p.getInt("hour", 20), p.getInt("minute", 0));
    }

    private void startBiometricPrompt() {
        Executor executor = ContextCompat.getMainExecutor(this);
        BiometricPrompt prompt = new BiometricPrompt(this, executor, new BiometricPrompt.AuthenticationCallback() {
            @Override
            public void onAuthenticationSucceeded(BiometricPrompt.AuthenticationResult result) {
                if (webView != null) webView.evaluateJavascript("window.onBiometricResult && window.onBiometricResult(true)", null);
            }
            @Override
            public void onAuthenticationError(int errorCode, CharSequence errString) {
                if (webView != null) webView.evaluateJavascript("window.onBiometricResult && window.onBiometricResult(false)", null);
            }
            @Override
            public void onAuthenticationFailed() {
                if (webView != null) webView.evaluateJavascript("window.onBiometricResult && window.onBiometricResult(false)", null);
            }
        });
        BiometricPrompt.PromptInfo.Builder builder = new BiometricPrompt.PromptInfo.Builder()
                .setTitle("মিল হিসাব নিরাপত্তা")
                .setSubtitle("ফিঙ্গারপ্রিন্ট বা ফোনের নিরাপত্তা যাচাই করুন");
        if (Build.VERSION.SDK_INT >= 30) {
            builder.setAllowedAuthenticators(BiometricManager.Authenticators.BIOMETRIC_WEAK |
                    BiometricManager.Authenticators.DEVICE_CREDENTIAL);
        } else {
            builder.setAllowedAuthenticators(BiometricManager.Authenticators.BIOMETRIC_WEAK)
                    .setNegativeButtonText("PIN দিয়ে খুলুন");
        }
        try {
            prompt.authenticate(builder.build());
        } catch (Exception e) {
            if (webView != null) webView.evaluateJavascript("window.onBiometricResult && window.onBiometricResult(false)", null);
        }
    }

    private void ensureNotificationPermission() {
        if (Build.VERSION.SDK_INT >= 33 &&
                checkSelfPermission("android.permission.POST_NOTIFICATIONS") != PackageManager.PERMISSION_GRANTED) {
            requestPermissions(new String[]{"android.permission.POST_NOTIFICATIONS"}, REQUEST_NOTIFICATIONS);
        } else {
            createNotificationChannel();
        }
    }

    private void createNotificationChannel() {
        if (Build.VERSION.SDK_INT >= 26) {
            NotificationChannel channel = new NotificationChannel(CHANNEL_ID, "বকেয়া মনে করিয়ে দেওয়া",
                    NotificationManager.IMPORTANCE_DEFAULT);
            channel.setDescription("মিল হিসাব অ্যাপের দৈনিক বকেয়া নোটিফিকেশন");
            NotificationManager manager = getSystemService(NotificationManager.class);
            if (manager != null) manager.createNotificationChannel(channel);
        }
    }

    private void postDueNotification(String title, String message) {
        if (Build.VERSION.SDK_INT >= 33 &&
                checkSelfPermission("android.permission.POST_NOTIFICATIONS") != PackageManager.PERMISSION_GRANTED) return;
        createNotificationChannel();
        Intent open = new Intent(this, MainActivity.class);
        PendingIntent pending = PendingIntent.getActivity(this, 0, open,
                PendingIntent.FLAG_UPDATE_CURRENT | (Build.VERSION.SDK_INT >= 23 ? PendingIntent.FLAG_IMMUTABLE : 0));
        Notification.Builder builder = Build.VERSION.SDK_INT >= 26
                ? new Notification.Builder(this, CHANNEL_ID) : new Notification.Builder(this);
        builder.setSmallIcon(android.R.drawable.ic_dialog_info)
                .setContentTitle(title == null ? "মিল হিসাব" : title)
                .setContentText(message == null ? "বকেয়া হিসাব দেখুন" : message)
                .setContentIntent(pending).setAutoCancel(true);
        NotificationManager manager = (NotificationManager) getSystemService(NOTIFICATION_SERVICE);
        if (manager != null) manager.notify(8102, builder.build());
    }

    @Override
    public void onRequestPermissionsResult(int requestCode, String[] permissions, int[] grantResults) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults);
        if (requestCode == REQUEST_NOTIFICATIONS && grantResults.length > 0 &&
                grantResults[0] == PackageManager.PERMISSION_GRANTED) {
            postDueNotification(pendingTitle, pendingMessage);
            pendingTitle = null;
            pendingMessage = null;
        }
        if (requestCode == REQUEST_RECORD_AUDIO) {
            if (grantResults.length > 0 && grantResults[0] == PackageManager.PERMISSION_GRANTED && voiceStartPending) {
                voiceStartPending = false;
                startVoiceRecognition();
            } else {
                voiceStartPending = false;
                if (webView != null) webView.evaluateJavascript("window.__voiceError && window.__voiceError('not-allowed')", null);
            }
        }
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        if (requestCode == REQUEST_FILE_CHOOSER) {
            if (fileChooserCallback != null) {
                Uri[] results = WebChromeClient.FileChooserParams.parseResult(resultCode, data);
                fileChooserCallback.onReceiveValue(results);
                fileChooserCallback = null;
            }
        }
    }

    @Override
    protected void onDestroy() {
        stopVoiceRecognition();
        super.onDestroy();
    }

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        getWindow().setSoftInputMode(WindowManager.LayoutParams.SOFT_INPUT_ADJUST_RESIZE);
        if (Build.VERSION.SDK_INT >= 30) getWindow().setDecorFitsSystemWindows(true);
        if (Build.VERSION.SDK_INT >= 21) {
            getWindow().clearFlags(WindowManager.LayoutParams.FLAG_TRANSLUCENT_STATUS |
                    WindowManager.LayoutParams.FLAG_TRANSLUCENT_NAVIGATION);
            getWindow().addFlags(WindowManager.LayoutParams.FLAG_DRAWS_SYSTEM_BAR_BACKGROUNDS);
            getWindow().setStatusBarColor(android.graphics.Color.rgb(0, 105, 55));
            getWindow().setNavigationBarColor(android.graphics.Color.rgb(0, 105, 55));
            getWindow().getDecorView().setSystemUiVisibility(0);
        }
        webView = new WebView(this);
        webView.setBackgroundColor(0xFFFFFFFF);
        WebSettings settings = webView.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setTextZoom(100);
        settings.setDomStorageEnabled(true);
        settings.setDatabaseEnabled(true);
        settings.setAllowFileAccess(true);
        settings.setAllowContentAccess(true);
        settings.setAllowUniversalAccessFromFileURLs(true);
        settings.setAllowFileAccessFromFileURLs(true);
        settings.setJavaScriptCanOpenWindowsAutomatically(true);
        settings.setSupportMultipleWindows(false);
        settings.setBuiltInZoomControls(false);
        settings.setDisplayZoomControls(false);
        webView.addJavascriptInterface(new PrintBridge(), "AndroidPrint");
        webView.addJavascriptInterface(new AppBridge(), "AndroidBridge");
        webView.addJavascriptInterface(new VoiceBridge(), "MealVoice");
        webView.addJavascriptInterface(new DownloadBridge(), "MealDownload");
        webView.setWebViewClient(new WebViewClient());
        webView.setDownloadListener((url, userAgent, contentDisposition, mimetype, contentLength) -> {
            if (url == null || url.startsWith("blob:")) return;
            try {
                DownloadManager.Request req = new DownloadManager.Request(Uri.parse(url));
                req.setMimeType(mimetype);
                req.addRequestHeader("User-Agent", userAgent);
                req.setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED);
                req.setDestinationInExternalPublicDir(Environment.DIRECTORY_DOWNLOADS,
                        URLUtil.guessFileName(url, contentDisposition, mimetype));
                DownloadManager dm = (DownloadManager) getSystemService(DOWNLOAD_SERVICE);
                if (dm != null) dm.enqueue(req);
            } catch (Exception ignored) { }
        });
        webView.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> filePathCallback, FileChooserParams fileChooserParams) {
                if (fileChooserCallback != null) fileChooserCallback.onReceiveValue(null);
                fileChooserCallback = filePathCallback;
                Intent intent = fileChooserParams.createIntent();
                try { startActivityForResult(intent, REQUEST_FILE_CHOOSER); } catch (Exception e) { fileChooserCallback = null; return false; }
                return true;
            }
        });
        setContentView(webView);
        restoreReminderSchedule();
        webView.loadUrl("file:///android_asset/index.html");
    }

    @Override
    public void onBackPressed() {
        if (webView != null && webView.canGoBack()) webView.goBack();
        else super.onBackPressed();
    }
}