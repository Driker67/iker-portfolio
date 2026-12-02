import javafx.event.ActionEvent;
import javafx.fxml.FXML;
import javafx.fxml.FXMLLoader;
import javafx.scene.Node;
import javafx.scene.Scene;
import javafx.scene.control.Button;
import javafx.scene.control.DatePicker;
import javafx.scene.control.MenuButton;
import javafx.scene.control.MenuItem;
import javafx.scene.control.TextArea;
import javafx.stage.Stage;

import java.io.IOException;

public class Controller {

    @FXML private TextArea txtNombre;
    @FXML private MenuButton numPersonas;
    @FXML private MenuButton tipoMesa;
    @FXML private MenuButton hora;
    @FXML private DatePicker fecha;
    @FXML private TextArea cosasExtras;
    @FXML private TextArea comentarios;
    @FXML private Button boton;

    @FXML
    public void initialize() {
        configurarMenuButton(numPersonas);
        configurarMenuButton(tipoMesa);
        configurarMenuButton(hora);
    }

    private void configurarMenuButton(MenuButton menuButton) {
        for (MenuItem item : menuButton.getItems()) {
            item.setOnAction(e -> menuButton.setText(item.getText()));
        }
    }

    @FXML
    private void handleGuardar(ActionEvent event) {
        try {
            FXMLLoader loader = new FXMLLoader(getClass().getResource("/restaurante - resultado.fxml"));
            Scene scene = new Scene(loader.load());

            ResultadoController resultadoController = loader.getController();
            
            String fechaTexto = (fecha.getValue() != null) ? fecha.getValue().toString() : "No indicada";
            
            resultadoController.cargarDatos(
                txtNombre.getText(),
                numPersonas.getText(),
                tipoMesa.getText(),
                hora.getText(),
                fechaTexto,
                comentarios.getText()
            );

            Stage stage = (Stage) ((Node) event.getSource()).getScene().getWindow();
            stage.setScene(scene);
            stage.show();

        } catch (IOException e) {
            e.printStackTrace();
        }
    }
}