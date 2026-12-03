# Naim

Controle sus streamers Naim (Uniti, Star, Atom, Nova, Mu-so, ND5 XS 2...) desde Gladys, solo por su red local: sin cuenta y sin nube.

## Instalación

1. En Gladys, abra **Integraciones** y después la tienda de integraciones externas.
2. Busque **Naim** y haga clic en **Instalar**.
3. Espere a que arranque el contenedor: la integración aparece en la lista.

## Configuración

Abra la pestaña **Configuración** y rellene:

- **Dirección del streamer**: la dirección IP o el nombre de host del streamer. Asígnele una dirección fija (reserva DHCP en su router), porque el dispositivo de Gladys está ligado a ella.
- **Puerto de la API**: 15081 salvo cambio.
- **Intervalo de actualización**: frecuencia de lectura del streamer (mínimo un minuto).

El botón **Probar la conexión** comprueba que el streamer responde.

## Dispositivos

Descubra el dispositivo **Naim streamer** en Gladys y añádalo. Expone el encendido, el estado de reproducción (reproducir, pausa, detener), el título, el artista, el álbum y la carátula, el volumen, el silencio y los botones anterior / siguiente.

## Escenas y paneles

- **Disparadores**: _Pista cambiada_ (variables: título, artista, álbum) y _Encendido cambiado_ (encendido o en espera).
- **Acciones**: _Ajustar el volumen_ (0 a 100), _Controlar la reproducción_ (reproducir, pausa, detener, siguiente, anterior) y _Encender o poner en espera_.
- **Widget**: _Naim en reproducción_ muestra el título, el artista y el volumen, con los botones anterior, reproducir/pausa, siguiente y encendido/espera.

## Ayuda

¿Una pregunta o un problema? Pregunte en el [foro de la comunidad de Gladys](https://community.gladysassistant.com) o abra una incidencia en el [repositorio de GitHub](https://github.com/gboulvin/gladys-naim/issues).
