import React, { useRef, useState, useEffect } from 'react';
import {
  View,
  Text,
  Pressable,
  Animated,
  Dimensions,
  StyleSheet,
  Modal,
  SafeAreaView,
  PanResponder,
  Image,
} from 'react-native';
import Sound from 'react-native-sound';
import AsyncStorage from '@react-native-async-storage/async-storage';
const { width: ancho, height: alto } = Dimensions.get('window');
const PALETA_Y = alto - 100;
const VELOCIDAD_MAX_NIVEL4 = 600; 
interface Nivel {
  id: number;
  nombre: string;
  puntuacionObjetivo: number;
  anchoPaleta: number;
  velocidadInicial: { x: number; y: number };
  tieneFlechasMoviles?: boolean;
  tamanoPelota: number;
}
interface Flecha {
  id: number;
  x: number;
  y: number;
}

const NIVELES: Nivel[] = [
  { id: 1, nombre: 'Nivel 1', puntuacionObjetivo:  5, anchoPaleta: 120, velocidadInicial: { x: 150, y: 250 }, tamanoPelota: 50 },
  { id: 2, nombre: 'Nivel 2', puntuacionObjetivo: 10, anchoPaleta: 100, velocidadInicial: { x: 200, y: 300 }, tamanoPelota: 35 },
  { id: 3, nombre: 'Nivel 3', puntuacionObjetivo: 15, anchoPaleta: 90, velocidadInicial: { x: 250, y: 350 }, tamanoPelota: 40 },
  { id: 4, nombre: 'Nivel 4', puntuacionObjetivo: 20, anchoPaleta: 80, velocidadInicial: { x: 300, y: 400 },tieneFlechasMoviles: true, tamanoPelota: 25},
];

let sonidoSeleccion: Sound | null = null;
let sonidoVictoria: Sound | null = null;
let sonidoDerrota: Sound | null = null;
let sonidoFondoMenu: Sound | null = null;
let sonidoFondoNivel4: Sound | null = null;
let sonidoFondoNivel3: Sound | null = null;
let sonidoFondoNivel2: Sound | null = null;
let sonidoFondoNivel1: Sound | null = null;
let sonidoImpactoFlecha: Sound | null = null;
const piscinaRebotes: Sound[] = [];

const cargarSonidos = () => {
  sonidoSeleccion = new Sound('select.mp3', Sound.MAIN_BUNDLE, (error) => {
    if (error) console.log('Falló al cargar select.mp3:', error);
  });
  sonidoVictoria = new Sound('win.mp3', Sound.MAIN_BUNDLE, (error) => {
    if (error) console.log('Falló al cargar win.mp3:', error);
  });
  sonidoDerrota = new Sound('lose.mp3', Sound.MAIN_BUNDLE, (error) => {
    if (error) console.log('Falló al cargar lose.mp3:', error);
  });
  sonidoFondoMenu = new Sound('menubackground.mp3', Sound.MAIN_BUNDLE, (error) => {
    if (error) console.log('Falló al cargar menu-background.mp3:', error);
  });
  sonidoFondoNivel4 = new Sound('level4background.mp3', Sound.MAIN_BUNDLE, (error) => {
    if (error) console.log('Falló al cargar level4-background.mp3:', error);
  });
  sonidoFondoNivel3 = new Sound('level3background.mp3', Sound.MAIN_BUNDLE, (error) => {
    if (error) console.log('Falló al cargar level3background-espacio.mp3:', error);
  });
  sonidoFondoNivel2 = new Sound('level2background.mp3', Sound.MAIN_BUNDLE, (error) => {
    if (error) console.log('Falló al cargar level2-background.mp3:', error);
  });
  sonidoFondoNivel1 = new Sound('level1background.mp3', Sound.MAIN_BUNDLE, (error) => {
    if (error) console.log('Falló al cargar level1background-sea.mp3:', error);
  });
  sonidoImpactoFlecha = new Sound('arrowhit.mp3', Sound.MAIN_BUNDLE, (error) => {
    if (error) console.log('Falló al cargar arrow-hit.mp3:', error);
  });

  sonidoFondoMenu?.setNumberOfLoops(-1);
  sonidoFondoNivel4?.setNumberOfLoops(-1);
  sonidoFondoNivel3?.setNumberOfLoops(-1);
  sonidoFondoNivel2?.setNumberOfLoops(-1);
  sonidoFondoNivel1?.setNumberOfLoops(-1);
  sonidoFondoMenu?.setVolume(0.3);
  sonidoFondoNivel4?.setVolume(0.1);
  sonidoFondoNivel3?.setVolume(0.1);
  sonidoFondoNivel2?.setVolume(0.1);
  sonidoFondoNivel1?.setVolume(0.1);
  sonidoImpactoFlecha?.setVolume(1);

  for (let i = 0; i < 5; i++) {
    const rebote = new Sound('bounce.mp3', Sound.MAIN_BUNDLE, (error) => {
      if (error) console.log(`Falló al cargar bounce.mp3 #${i}:`, error);
    });
    rebote.setVolume(0.6);
    piscinaRebotes.push(rebote);
  }
};

let indiceRebote = 0;
const reproducirSonidoRebote = () => {
  if (piscinaRebotes.length === 0) return;
  const sonido = piscinaRebotes[indiceRebote % piscinaRebotes.length];
  indiceRebote++;
  if (!sonido?.isLoaded()) return;
  sonido.stop(() => {
    sonido.play();
  });
};

const reproducirSonidoSeleccion = () => sonidoSeleccion?.play();
const reproducirSonidoVictoria = () => {
  sonidoVictoria?.play();
};
const reproducirSonidoDerrota = () => {
  sonidoDerrota?.play();
};

const Juego = (props: any) => {
  const nivel = props.nivel;
  const alGanar = props.alGanar;
  const alReiniciar = props.alReiniciar;
  const alVolverAlMenu = props.alVolverAlMenu;
  const estaPausado = props.estaPausado;
  const alternarPausa = props.alternarPausa;
  const alActualizarPuntuacion = props.alActualizarPuntuacion;

  const ANCHO_PALETA = nivel.anchoPaleta;
  const TAMANO_PELOTA = nivel.tamanoPelota;

  const [puntuacion, setPuntuacion] = useState(0);
  const [juegoTerminado, setJuegoTerminado] = useState(false);
  const [haGanado, setHaGanado] = useState(false);
  const [mostrarPantallaResultado, setMostrarPantallaResultado] = useState(false);
  const [renderizarFlechas, setRenderizarFlechas] = useState<Flecha[]>([]);

  const pelotaX = useRef(new Animated.Value(ancho / 2)).current;
  const pelotaY = useRef(new Animated.Value(60)).current;
  const paletaX = useRef(new Animated.Value(ancho / 3 - ANCHO_PALETA / 2)).current;

  const estiloPelota = nivel.id === 3 ? { backgroundColor: '#FF4500', borderRadius: TAMANO_PELOTA / 2 } : { backgroundColor: 'white' };
  const estiloPaleta = nivel.id === 3 ? { backgroundColor: '#A9A9A9', borderRadius: 5, height: 15 } : { backgroundColor: 'white', borderRadius: 10 };

  const pelota2XRef = useRef<Animated.Value | null>(null);
  const pelota2YRef = useRef<Animated.Value | null>(null);
  const posicion2Ref = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const velocidad2Ref = useRef<{ x: number; y: number }>({ x: 0, y: 0 });

  useEffect(() => {
    if (nivel.id === 4) {
      const inicialX = ancho / 2 - 40;
      const inicialY = 60;
      const inicialVelX = nivel.velocidadInicial.x * (Math.random() > 0.5 ? 1 : -1);
      const inicialVelY = nivel.velocidadInicial.y;

      pelota2XRef.current = new Animated.Value(inicialX) as any;
      pelota2YRef.current = new Animated.Value(inicialY) as any;
      posicion2Ref.current = { x: inicialX, y: inicialY };
      velocidad2Ref.current = { x: inicialVelX, y: inicialVelY };
    }
  }, [nivel.id]);

  const posicionRef = useRef({ x: ancho / 2, y: 40 });
  const velocidadRef = useRef({ ...nivel.velocidadInicial });

  const paletaXRef = useRef(ancho / 2 - ANCHO_PALETA / 2);
  const idFlechaRef = useRef(0);
  const ultimaHoraFlecha = useRef(Date.now());
  const flechasRef = useRef<Flecha[]>([]);

  const respondedorTactil = PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onMoveShouldSetPanResponder: () => true,
    onPanResponderMove: (evt, _estadoGesto) => {
      if (mostrarPantallaResultado || estaPausado) return;
      const nuevoX = evt.nativeEvent.pageX - ANCHO_PALETA / 2;
      const xLimitado = Math.max(0, Math.min(nuevoX, ancho - ANCHO_PALETA));
      paletaX.setValue(xLimitado);
    },
  });

  useEffect(() => {
    const id = paletaX.addListener(({ value }) => {
      paletaXRef.current = value;
    });
    return () => paletaX.removeListener(id);
  }, [paletaX]);

  useEffect(() => {
    if (estaPausado || juegoTerminado || haGanado) return;

    let ultimaHora = Date.now();
    const bucleJuego = setInterval(() => {
      const ahora = Date.now();
      const dt = (ahora - ultimaHora) / 1000;
      ultimaHora = ahora;

      if (nivel.tieneFlechasMoviles) {
        const tiempoDesdeUltimaFlecha = ahora - ultimaHoraFlecha.current;
        if (tiempoDesdeUltimaFlecha >= 6000) {
          ultimaHoraFlecha.current = ahora;
          const nuevasFlechas = Array.from({ length: 3 }, (_, i) => ({
            id: idFlechaRef.current++,
            x: ancho,
            y: 80 + i * 120,
          }));
          flechasRef.current.push(...nuevasFlechas);
        }

        flechasRef.current = flechasRef.current
          .map(flecha => ({ ...flecha, x: flecha.x - 200 * dt }))
          .filter(flecha => flecha.x > -50);
      }

      let nuevoX = posicionRef.current.x + velocidadRef.current.x * dt;
      let nuevoY = posicionRef.current.y + velocidadRef.current.y * dt;

      if (nuevoX <= 0) {
        nuevoX = 0;
        velocidadRef.current.x *= -1;
        reproducirSonidoRebote();
      } else if (nuevoX + TAMANO_PELOTA >= ancho) {
        nuevoX = ancho - TAMANO_PELOTA;
        velocidadRef.current.x *= -1;
        reproducirSonidoRebote();
      }

      if (nuevoY <= 0) {
        nuevoY = 0;
        velocidadRef.current.y *= -1;
        reproducirSonidoRebote();
      }

      if (nivel.tieneFlechasMoviles && flechasRef.current.length > 0) {
        const izquierdaPelota = nuevoX;
        const derechaPelota = nuevoX + TAMANO_PELOTA;
        const arribaPelota = nuevoY;
        const abajoPelota = nuevoY + TAMANO_PELOTA;

        for (const flecha of flechasRef.current) {
          const izquierdaFlecha = flecha.x;
          const derechaFlecha = flecha.x + 40;
          const arribaFlecha = flecha.y;
          const abajoFlecha = flecha.y + 20;

          if (
            derechaPelota > izquierdaFlecha &&
            izquierdaPelota < derechaFlecha &&
            abajoPelota > arribaFlecha &&
            arribaPelota < abajoFlecha
          ) {
            sonidoImpactoFlecha?.stop(() => {
              sonidoImpactoFlecha?.play();
            });

            const velocidadActual = Math.sqrt(
              velocidadRef.current.x ** 2 + velocidadRef.current.y ** 2
            );
            const factorVelocidad = 1.3;
            const anguloAleatorio = (Math.random() - 0.5) * (Math.PI / 1.5);

            velocidadRef.current.x = Math.cos(anguloAleatorio) * velocidadActual * factorVelocidad;
            velocidadRef.current.y = Math.sin(anguloAleatorio) * velocidadActual * factorVelocidad;

            if (nivel.id === 4) {
              const nuevaVelocidad = Math.sqrt(
                velocidadRef.current.x ** 2 + velocidadRef.current.y ** 2
              );
              if (nuevaVelocidad > VELOCIDAD_MAX_NIVEL4) {
                const ratio = VELOCIDAD_MAX_NIVEL4 / nuevaVelocidad;
                velocidadRef.current.x *= ratio;
                velocidadRef.current.y *= ratio;
              }
            }

            if (velocidadRef.current.y < 0) {
              nuevoY = arribaFlecha - TAMANO_PELOTA - 1;
            } else {
              nuevoY = abajoFlecha + 1;
            }

            flechasRef.current = flechasRef.current.filter(a => a.id !== flecha.id);
            break;
          }
        }
      }

      const izquierdaPaleta = paletaXRef.current;
      const derechaPaleta = paletaXRef.current + ANCHO_PALETA;
      const abajoPelota = nuevoY + TAMANO_PELOTA;
      const centroXPelota = nuevoX + TAMANO_PELOTA / 2;

      if (
        velocidadRef.current.y > 0 &&
        abajoPelota >= PALETA_Y &&
        abajoPelota - velocidadRef.current.y * dt <= PALETA_Y + 20
      ) {
        if (centroXPelota >= izquierdaPaleta && centroXPelota <= derechaPaleta) {
          const impacto = (centroXPelota - (izquierdaPaleta + ANCHO_PALETA / 2)) / (ANCHO_PALETA / 2);
          const anguloMax = Math.PI / 3;
          const anguloRebote = impacto * anguloMax;

          let velocidad = Math.sqrt(
            velocidadRef.current.x ** 2 + velocidadRef.current.y ** 2
          ) * 1.02;

          velocidadRef.current.x = Math.sin(anguloRebote) * velocidad;
          velocidadRef.current.y = -Math.abs(Math.cos(anguloRebote) * velocidad);

          if (nivel.id === 4) {
            const velocidadActual = Math.sqrt(
              velocidadRef.current.x ** 2 + velocidadRef.current.y ** 2
            );
            if (velocidadActual > VELOCIDAD_MAX_NIVEL4) {
              const ratio = VELOCIDAD_MAX_NIVEL4 / velocidadActual;
              velocidadRef.current.x *= ratio;
              velocidadRef.current.y *= ratio;
            }
          }

          const nuevaPuntuacion = puntuacion + 1;
          setPuntuacion(nuevaPuntuacion);
          alActualizarPuntuacion(nuevaPuntuacion);
          reproducirSonidoRebote();

          if (nuevaPuntuacion >= nivel.puntuacionObjetivo) {
            setHaGanado(true);
            setMostrarPantallaResultado(true);
            reproducirSonidoVictoria();
            return;
          }

          nuevoY = PALETA_Y - TAMANO_PELOTA - 1;
        }
      }

      if (nuevoY > alto) {
        setJuegoTerminado(true);
        setMostrarPantallaResultado(true);
        reproducirSonidoDerrota();
        return;
      }

      posicionRef.current.x = nuevoX;
      posicionRef.current.y = nuevoY;
      pelotaX.setValue(nuevoX);
      pelotaY.setValue(nuevoY);

      if (nivel.id === 4 && pelota2XRef.current && pelota2YRef.current) {
        let nuevoX2 = posicion2Ref.current.x + velocidad2Ref.current.x * dt;
        let nuevoY2 = posicion2Ref.current.y + velocidad2Ref.current.y * dt;

        if (nuevoX2 <= 0) {
          nuevoX2 = 0;
          velocidad2Ref.current.x *= -1;
          reproducirSonidoRebote();
        } else if (nuevoX2 + TAMANO_PELOTA >= ancho) {
          nuevoX2 = ancho - TAMANO_PELOTA;
          velocidad2Ref.current.x *= -1;
          reproducirSonidoRebote();
        }

        if (nuevoY2 <= 0) {
          nuevoY2 = 0;
          velocidad2Ref.current.y *= -1;
          reproducirSonidoRebote();
        }

        if (nivel.tieneFlechasMoviles && flechasRef.current.length > 0) {
          const izquierdaPelota2 = nuevoX2;
          const derechaPelota2 = nuevoX2 + TAMANO_PELOTA;
          const arribaPelota2 = nuevoY2;
          const abajoPelota2 = nuevoY2 + TAMANO_PELOTA;

          for (const flecha of flechasRef.current) {
            const izquierdaFlecha = flecha.x;
            const derechaFlecha = flecha.x + 40;
            const arribaFlecha = flecha.y;
            const abajoFlecha = flecha.y + 20;

            if (
              derechaPelota2 > izquierdaFlecha &&
              izquierdaPelota2 < derechaFlecha &&
              abajoPelota2 > arribaFlecha &&
              arribaPelota2 < abajoFlecha
            ) {
              sonidoImpactoFlecha?.stop(() => sonidoImpactoFlecha?.play());

              const velocidadActual2 = Math.sqrt(
                velocidad2Ref.current.x ** 2 + velocidad2Ref.current.y ** 2
              );
              const factorVelocidad = 1.3;
              const anguloAleatorio = (Math.random() - 0.5) * (Math.PI / 1.5);

              velocidad2Ref.current.x = Math.cos(anguloAleatorio) * velocidadActual2 * factorVelocidad;
              velocidad2Ref.current.y = Math.sin(anguloAleatorio) * velocidadActual2 * factorVelocidad;

              const nuevaVelocidad2 = Math.sqrt(
                velocidad2Ref.current.x ** 2 + velocidad2Ref.current.y ** 2
              );
              if (nuevaVelocidad2 > VELOCIDAD_MAX_NIVEL4) {
                const ratio = VELOCIDAD_MAX_NIVEL4 / nuevaVelocidad2;
                velocidad2Ref.current.x *= ratio;
                velocidad2Ref.current.y *= ratio;
              }

              if (velocidadRef.current.y < 0) {
                nuevoY2 = arribaFlecha - TAMANO_PELOTA - 1;
              } else {
                nuevoY2 = abajoFlecha + 1;
              }

              flechasRef.current = flechasRef.current.filter(a => a.id !== flecha.id);
              break;
            }
          }
        }

        const abajoPelota2 = nuevoY2 + TAMANO_PELOTA;
        const centroXPelota2 = nuevoX2 + TAMANO_PELOTA / 2;

        if (
          velocidad2Ref.current.y > 0 &&
          abajoPelota2 >= PALETA_Y &&
          abajoPelota2 - velocidad2Ref.current.y * dt <= PALETA_Y + 20
        ) {
          if (centroXPelota2 >= izquierdaPaleta && centroXPelota2 <= derechaPaleta) {
            const impacto = (centroXPelota2 - (izquierdaPaleta + ANCHO_PALETA / 2)) / (ANCHO_PALETA / 2);
            const anguloMax = Math.PI / 3;
            const anguloRebote = impacto * anguloMax;

            let velocidad2 = Math.sqrt(
              velocidad2Ref.current.x ** 2 + velocidad2Ref.current.y ** 2
            ) * 1.02;

            velocidad2Ref.current.x = Math.sin(anguloRebote) * velocidad2;
            velocidad2Ref.current.y = -Math.abs(Math.cos(anguloRebote) * velocidad2);

            const velocidadActual2 = Math.sqrt(
              velocidad2Ref.current.x ** 2 + velocidad2Ref.current.y ** 2
            );
            if (velocidadActual2 > VELOCIDAD_MAX_NIVEL4) {
              const ratio = VELOCIDAD_MAX_NIVEL4 / velocidadActual2;
              velocidad2Ref.current.x *= ratio;
              velocidad2Ref.current.y *= ratio;
            }

            const nuevaPuntuacion = puntuacion + 1;
            setPuntuacion(nuevaPuntuacion);
            alActualizarPuntuacion(nuevaPuntuacion);
            reproducirSonidoRebote();

            if (nuevaPuntuacion >= nivel.puntuacionObjetivo) {
              setHaGanado(true);
              setMostrarPantallaResultado(true);
              reproducirSonidoVictoria();
              return;
            }

            nuevoY2 = PALETA_Y - TAMANO_PELOTA - 1;
          }
        }

        if (nuevoY2 > alto) {
          setJuegoTerminado(true);
          setMostrarPantallaResultado(true);
          reproducirSonidoDerrota();
          return;
        }

        posicion2Ref.current.x = nuevoX2;
        posicion2Ref.current.y = nuevoY2;
        pelota2XRef.current.setValue(nuevoX2);
        pelota2YRef.current.setValue(nuevoY2);
      }

      setRenderizarFlechas([...flechasRef.current]);
    }, 16);

    return () => clearInterval(bucleJuego);
  }, [estaPausado, juegoTerminado, haGanado, puntuacion, nivel, ANCHO_PALETA, pelotaX, pelotaY, alActualizarPuntuacion]);

  const manejarReinicio = () => {
    alReiniciar();
  };

  const manejarSiguiente = () => {
    alGanar();
  };

  const manejarVolverAlMenu = () => {
    alVolverAlMenu();
  };

  return (
    <View style={estilos.contenedorJuego}>
      {nivel.id === 1 && (
        <Image
          source={require('./assets/fondo-nivel1.png')}
          style={StyleSheet.absoluteFill}
          resizeMode="cover"
        />
      )}

      {nivel.id === 2 && (
        <Image
          source={require('./assets/fondo-nivel2.jpg')}
          style={StyleSheet.absoluteFill}
          resizeMode="cover"
        />
      )}

      {nivel.id === 3 && (
        <Image
          source={require('./assets/fondo-nivel3-espacio.jpg')}
          style={StyleSheet.absoluteFill}
          resizeMode="cover"
        />
      )}

      {nivel.id === 4 && (
        <Image
          source={require('./assets/fondo-nivel4.png')}
          style={StyleSheet.absoluteFill}
          resizeMode="cover"
        />
      )}
      
      <View {...respondedorTactil.panHandlers} style={StyleSheet.absoluteFillObject}>
        {nivel.id === 1 ? (
          <Animated.Image
            source={require('./assets/pelota-nivel1.png')}
            style={{
              position: 'absolute',
              width: TAMANO_PELOTA,
              height: TAMANO_PELOTA,
              left: pelotaX,
              top: pelotaY,
              borderRadius: TAMANO_PELOTA / 2,
            }}
            resizeMode="contain"
          />
        ) 
         : nivel.id === 2 ? (
          <Animated.Image
            source={require('./assets/pelota-nivel2.png')}
            style={{
              position: 'absolute',
              width: TAMANO_PELOTA,
              height: TAMANO_PELOTA,
              left: pelotaX,
              top: pelotaY,
              borderRadius: TAMANO_PELOTA / 2,
            }}
            resizeMode="contain"
          />
        ) 
        : nivel.id === 3 ? (
          <Animated.Image
            source={require('./assets/pelota-nivel3.png')}
            style={{
              position: 'absolute',
              width: TAMANO_PELOTA,
              height: TAMANO_PELOTA,
              left: pelotaX,
              top: pelotaY,
              borderRadius: TAMANO_PELOTA / 2,
            }}
            resizeMode="contain"
          />
        ) : (
          <Animated.View style={[estilos.pelota, estiloPelota, { left: pelotaX, top: pelotaY, width: TAMANO_PELOTA, height: TAMANO_PELOTA, borderRadius: TAMANO_PELOTA / 2 }]} />
        )}

        {nivel.id === 4 && pelota2XRef.current && pelota2YRef.current && (
          <Animated.View
            style={[
              estilos.pelotaMorada,
              { left: pelota2XRef.current, top: pelota2YRef.current, width: TAMANO_PELOTA, height: TAMANO_PELOTA, borderRadius: TAMANO_PELOTA / 2 }
            ]}
          />
        )}

        <Animated.View
          style={[
            estilos.paleta,
            estiloPaleta,
            { left: paletaX, top: PALETA_Y, width: ANCHO_PALETA },
          ]}
        />

        {nivel.tieneFlechasMoviles &&
          renderizarFlechas.map(flecha => (
            <Image
              key={flecha.id}
              source={require('./assets/flecha.png')}
              style={[
                estilos.imagenFlecha,
                { left: flecha.x, top: flecha.y }
              ]}
              resizeMode="contain"
            />
          ))}

       
      </View>

      {estaPausado && (
        <View style={estilos.superposicion}>
          <Text style={estilos.mensajeResultado}>Pausado</Text>
          <View style={estilos.filaBotones}>
            <Pressable onPress={alternarPausa} style={estilos.botonContinuar}>
              <Text style={estilos.textoBoton}>Reanudar</Text>
            </Pressable>
            <Pressable onPress={manejarVolverAlMenu} style={[estilos.botonContinuar, estilos.botonMenu]}>
              <Text style={estilos.textoBoton}>Volver al Menú</Text>
            </Pressable>
          </View>
        </View>
      )}

      {mostrarPantallaResultado && (
        <View style={estilos.superposicion}>
          <Text style={estilos.mensajeResultado}>
            {haGanado ? '¡Nivel completado!' : '¡Juego terminado!'}
          </Text>
          <View style={estilos.filaBotones}>
            <Pressable onPress={manejarReinicio} style={[estilos.botonContinuar, estilos.botonReinicio]}>
              <Text style={estilos.textoBoton}>Reiniciar Nivel</Text>
            </Pressable>
            {haGanado ? (
              nivel.id < NIVELES.length ? (
                <Pressable onPress={manejarSiguiente} style={[estilos.botonContinuar, estilos.botonSiguiente]}>
                  <Text style={estilos.textoBoton}>Siguiente Nivel</Text>
                </Pressable>
              ) : null
            ) : (
              <Pressable onPress={manejarVolverAlMenu} style={[estilos.botonContinuar, estilos.botonMenu]}>
                <Text style={estilos.textoBoton}>Volver al Menú</Text>
              </Pressable>
            )}
          </View>
        </View>
      )}
    </View>
  );
};

export default function ModalPong() {
  const [modalVisible, setModalVisible] = useState(true);
  const [pantallaActual, setPantallaActual] = useState<'inicio' | 'seleccionNivel' | 'jugando'>('inicio');
  const [nivelSeleccionado, setNivelSeleccionado] = useState<Nivel | null>(null);
  const [nivelesDesbloqueados, setNivelesDesbloqueados] = useState<number[]>([1]);
  const [claveJuego, setClaveJuego] = useState(0);
  const [puntuacionActual, setPuntuacionActual] = useState(0);
  const [estaPausado, setEstaPausado] = useState(false);

  useEffect(() => {
    cargarSonidos();

    const cargarNivelesDesbloqueados = async () => {
      try {
        const guardado = await AsyncStorage.getItem('pong_niveles_desbloqueados');
        if (guardado) {
          const niveles = JSON.parse(guardado);
          setNivelesDesbloqueados(niveles);
        }
      } catch (e) {
        console.warn('Falló al cargar niveles desbloqueados:', e);
      }
    };

    cargarNivelesDesbloqueados();

    sonidoFondoMenu?.play();

    return () => {
      sonidoFondoMenu?.stop();
      sonidoFondoNivel4?.stop();
      sonidoFondoNivel3?.stop();
      sonidoFondoNivel2?.stop();
      sonidoFondoNivel1?.stop();
      [
        sonidoSeleccion,
        sonidoVictoria,
        sonidoDerrota,
        sonidoFondoMenu,
        sonidoFondoNivel4,
        sonidoFondoNivel3,
        sonidoFondoNivel2,
        sonidoFondoNivel1,
        sonidoImpactoFlecha,
      ].forEach(s => s?.release());
      piscinaRebotes.forEach(sonido => sonido.release());
    };
  }, []);

  const alternarPausa = () => {
    setEstaPausado(prev => !prev);
  };

  const actualizarPuntuacion = (puntuacion: number) => {
    setPuntuacionActual(puntuacion);
  };

  const iniciarJuego = (nivel: Nivel) => {
    reproducirSonidoSeleccion();
    sonidoFondoMenu?.stop();
    if (nivel.id === 4) {
      sonidoFondoNivel4?.play();
    }
    if (nivel.id === 3) {
      sonidoFondoNivel3?.play();
    }
    if (nivel.id === 2) {
      sonidoFondoNivel2?.play();
    }
    if (nivel.id === 1) {
      sonidoFondoNivel1?.play();
    }
    setNivelSeleccionado(nivel);
    setPantallaActual('jugando');
    setClaveJuego(prev => prev + 1);
    setPuntuacionActual(0);
    setEstaPausado(false);
  };

  const volverASeleccionNivel = () => {
    sonidoFondoNivel4?.stop();
    sonidoFondoNivel3?.stop();
    sonidoFondoNivel2?.stop();
    sonidoFondoNivel1?.stop();
    sonidoFondoMenu?.play();
    setPantallaActual('seleccionNivel');
    setNivelSeleccionado(null);
    setEstaPausado(false);
  };

  const manejarVictoria = () => {
    const siguienteNivel = (nivelSeleccionado?.id || 0) + 1;
    if (siguienteNivel <= 4 && !nivelesDesbloqueados.includes(siguienteNivel)) {
      const nuevosDesbloqueados = [...nivelesDesbloqueados, siguienteNivel];
      setNivelesDesbloqueados(nuevosDesbloqueados);
      AsyncStorage.setItem('pong_niveles_desbloqueados', JSON.stringify(nuevosDesbloqueados));
    }
    volverASeleccionNivel();
  };

  const manejarJuegoTerminado = () => {
    volverASeleccionNivel();
  };

  const manejarReinicio = () => {
    setClaveJuego(prev => prev + 1);
    setPuntuacionActual(0);
    setEstaPausado(false);
  };

  const manejarVolverAlMenu = () => {
    volverASeleccionNivel();
  };

  const cerrarModal = () => {
    sonidoFondoMenu?.stop();
    sonidoFondoNivel4?.stop();
    sonidoFondoNivel3?.stop();
    sonidoFondoNivel2?.stop();
    sonidoFondoNivel1?.stop();
    setModalVisible(false);
  };

  return (
    <SafeAreaView style={estilosExternos.contenedorCompleto}>
      <Modal
        animationType="slide"
        visible={modalVisible}
        onRequestClose={cerrarModal}
      >
        <SafeAreaView style={estilosExternos.contenedorModal}>
          {pantallaActual === 'inicio' && (
            <View style={estilos.pantallaInicio}>
              <Image
                source={require('./assets/pongini.png')}
                style={estilos.imagenFondo}
                resizeMode="cover"
              />
              <Pressable
                onPress={() => setPantallaActual('seleccionNivel')}
                style={estilos.botonJugar}
              >
                <Text style={estilos.textoBotonJugar}>Jugar</Text>
              </Pressable>
            </View>
          )}

          {pantallaActual === 'seleccionNivel' && (
            <>
              <View style={estilosExternos.encabezadoModal}>
                <Text style={estilosExternos.tituloModal}>Selecciona un nivel</Text>
              </View>
              <View style={estilos.menuNiveles}>
                {NIVELES.map((nivel) => {
                  const estaDesbloqueado = nivelesDesbloqueados.includes(nivel.id);
                  return (
                    <Pressable
                      key={nivel.id}
                      onPress={() => {
                        if (estaDesbloqueado) {
                          iniciarJuego(nivel);
                        }
                      }}
                      disabled={!estaDesbloqueado}
                      style={[
                        estilos.botonNivel,
                        !estaDesbloqueado && estilos.botonNivelDeshabilitado,
                      ]}
                    >
                      <Text style={estilos.textoNivel}>
                        {nivel.nombre} {!estaDesbloqueado ? '(Bloqueado)' : ''}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </>
          )}

          {pantallaActual === 'jugando' && nivelSeleccionado && (
            <>
              <View style={estilosExternos.encabezadoModal}>
                <Text style={estilosExternos.tituloModal}>{nivelSeleccionado.nombre}</Text>
                <Text style={estilos.encabezadoPuntuacion}>Puntos: {puntuacionActual}</Text>
                <View style={estilos.botonesEncabezado}>
                  <Pressable onPress={alternarPausa} style={estilos.botonPausaPequeno}>
                    <Text style={estilos.textoPausa}>⏸</Text>
                  </Pressable>
                  <Pressable onPress={manejarVolverAlMenu} style={estilos.botonVolverPequeno}>
                    <Text style={estilos.textoVolver}>←</Text>
                  </Pressable>
                </View>
              </View>
              <View key={claveJuego} style={estilos.contenedorJuego}>
                <Juego
                  nivel={nivelSeleccionado}
                  alGanar={manejarVictoria}
                  alJuegoTerminado={manejarJuegoTerminado}
                  alReiniciar={manejarReinicio}
                  alVolverAlMenu={manejarVolverAlMenu}
                  estaPausado={estaPausado}
                  alternarPausa={alternarPausa}
                  alActualizarPuntuacion={actualizarPuntuacion}
                />
              </View>
            </>
          )}
        </SafeAreaView>
      </Modal>
    </SafeAreaView>
  );
}

const estilosExternos = StyleSheet.create({
  contenedorCompleto: { flex: 1 },
  contenedorModal: { flex: 1, backgroundColor: '#041026' },
  encabezadoModal: {
    height: 64,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    backgroundColor: '#d4554f',
  },
  tituloModal: { color: 'white', fontSize: 18, fontWeight: '700' },
});

const estilos = StyleSheet.create({
  contenedorJuego: {
    flex: 1,
    backgroundColor: 'black',
  },
  pelota: {
    position: 'absolute',
  },
  pelotaMorada: {
    position: 'absolute',
    backgroundColor: 'purple',
  },
  imagenFlecha: {
    position: 'absolute',
    width: 40,
    height: 20,
  },
  paleta: {
    position: 'absolute',
    height: 20,
    borderRadius: 10,
  },
  encabezadoPuntuacion: {
    color: 'white',
    fontSize: 16,
    fontWeight: 'bold',
  },
  botonesEncabezado: {
    flexDirection: 'row',
    gap: 8,
  },
  botonPausaPequeno: {
    backgroundColor: 'rgba(255,255,255,0.2)',
    width: 32,
    height: 32,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
  },
  textoPausa: {
    color: 'white',
    fontSize: 16,
  },
  botonVolverPequeno: {
    backgroundColor: 'rgba(255,255,255,0.2)',
    width: 32,
    height: 32,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
  },
  textoVolver: {
    color: 'white',
    fontSize: 16,
  },
  superposicion: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.8)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  mensajeResultado: { color: 'white', fontSize: 28, marginBottom: 20 },
  filaBotones: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 20,
    flexWrap: 'wrap',
    justifyContent: 'center',
  },
  botonContinuar: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 10,
    minWidth: 140,
    alignItems: 'center',
  },
  textoBoton: { color: 'white', fontSize: 16, fontWeight: 'bold' },
  botonReinicio: { backgroundColor: '#4A5568' },
  botonSiguiente: { backgroundColor: '#49c281ff' },
  botonMenu: { backgroundColor: '#E53E3E' },
  menuNiveles: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
    backgroundColor: '#2e2f4d',
  },
  botonNivel: {
    backgroundColor: '#d4554f',
    width: '80%',
    paddingVertical: 15,
    borderRadius: 10,
    marginVertical: 8,
    alignItems: 'center',
  },
  botonNivelDeshabilitado: { opacity: 0.5 },
  textoNivel: { color: 'white', fontSize: 18, fontWeight: '600' },
  pantallaInicio: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#000',
  },
  imagenFondo: {
    position: 'absolute',
    width: '100%',
    height: '100%',
  },
botonJugar: {
  backgroundColor: '#C4473A', 
  paddingHorizontal: 48,
  paddingVertical: 16,
  borderRadius: 16,
  borderWidth: 3,
  borderColor: '#D4A85F', 
  elevation: 10,
  marginTop: 200,

  shadowColor: '#D4A85F',
  shadowOffset: { width: 0, height: 3 },
  shadowOpacity: 0.45,
  shadowRadius: 6,
},

textoBotonJugar: {
  color: '#FFF',
  fontSize: 24,
  fontWeight: 'bold',

  textShadowColor: '#8C6B32', 
  textShadowOffset: { width: 1, height: 1 },
  textShadowRadius: 3,
},

});