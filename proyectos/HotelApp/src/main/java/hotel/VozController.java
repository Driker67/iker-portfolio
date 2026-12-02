package hotel;

import javafx.concurrent.Task;
import javafx.fxml.FXML;
import javafx.scene.control.Button;
import javafx.scene.control.Label;
import javafx.scene.control.TextArea;
import org.vosk.Model;
import org.vosk.Recognizer;

import javax.sound.sampled.AudioFormat;
import javax.sound.sampled.AudioSystem;
import javax.sound.sampled.DataLine;
import javax.sound.sampled.TargetDataLine;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

public class VozController {
    @FXML private Label lblEstado;
    @FXML private TextArea txtResultado;
    @FXML private Button btnEscuchar;

    @FXML
    private void escuchar() {
        Path rutaModelo = Path.of("modelos", "vosk-model-small-es-0.42");
        if (!Files.isDirectory(rutaModelo)) {
            lblEstado.setText("Estado: falta el modelo de voz");
            txtResultado.setText("Descarga y descomprime vosk-model-small-es-0.42 dentro de la carpeta modelos. Consulta README.md.");
            return;
        }

        btnEscuchar.setDisable(true);
        lblEstado.setText("Estado: escuchando durante 5 segundos...");
        txtResultado.clear();

        Task<String> tarea = new Task<>() {
            @Override protected String call() throws Exception {
                AudioFormat formato = new AudioFormat(16000f, 16, 1, true, false);
                DataLine.Info info = new DataLine.Info(TargetDataLine.class, formato);
                if (!AudioSystem.isLineSupported(info)) {
                    throw new IllegalStateException("No se encuentra un micrófono compatible con audio mono a 16 kHz.");
                }
                try (Model modelo = new Model(rutaModelo.toString());
                     Recognizer reconocedor = new Recognizer(modelo, 16000f);
                     TargetDataLine microfono = (TargetDataLine) AudioSystem.getLine(info)) {
                    microfono.open(formato);
                    microfono.start();
                    byte[] buffer = new byte[4096];
                    long fin = System.currentTimeMillis() + 5000;
                    while (System.currentTimeMillis() < fin && !isCancelled()) {
                        int leidos = microfono.read(buffer, 0, buffer.length);
                        if (leidos > 0) reconocedor.acceptWaveForm(buffer, leidos);
                    }
                    microfono.stop();
                    return extraerTexto(reconocedor.getFinalResult());
                }
            }
        };

        tarea.setOnSucceeded(e -> {
            String resultado = tarea.getValue();
            txtResultado.setText(resultado.isBlank() ? "No se ha reconocido ninguna frase. Prueba a hablar más cerca del micrófono." : resultado);
            lblEstado.setText("Estado: finalizado");
            btnEscuchar.setDisable(false);
        });
        tarea.setOnFailed(e -> {
            Throwable error = tarea.getException();
            txtResultado.setText(error == null ? "Error desconocido." : error.getMessage());
            lblEstado.setText("Estado: error al escuchar");
            btnEscuchar.setDisable(false);
        });
        Thread hilo = new Thread(tarea, "reconocimiento-voz");
        hilo.setDaemon(true);
        hilo.start();
    }

    private String extraerTexto(String json) {
        Matcher matcher = Pattern.compile("\\\"text\\\"\\s*:\\s*\\\"(.*?)\\\"").matcher(json);
        return matcher.find() ? matcher.group(1) : "";
    }
}
