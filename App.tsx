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
const { width, height } = Dimensions.get('window');
const PADDLE_Y = height - 100;
const MAX_SPEED_LEVEL4 = 600; // Límite de velocidad en nivel 4 (px/seg)
interface Level {
  id: number;
  name: string;
  targetScore: number;
  paddleWidth: number;
  initialVelocity: { x: number; y: number };
  hasMovingArrows?: boolean;
  ballSize: number;
}
interface Arrow {
  id: number;
  x: number;
  y: number;
}

const LEVELS: Level[] = [
  { id: 1, name: 'Nivel 1', targetScore:  5, paddleWidth: 120, initialVelocity: { x: 150, y: 250 }, ballSize: 50 },
  { id: 2, name: 'Nivel 2', targetScore: 10, paddleWidth: 100, initialVelocity: { x: 200, y: 300 }, ballSize: 35 },
  { id: 3, name: 'Nivel 3', targetScore: 15, paddleWidth: 90, initialVelocity: { x: 250, y: 350 }, ballSize: 40 },
  { id: 4, name: 'Nivel 4', targetScore: 20, paddleWidth: 80, initialVelocity: { x: 300, y: 400 },hasMovingArrows: true, ballSize: 25},
];

// === SONIDOS GLOBALES ===
let selectSound: Sound | null = null;
let winSound: Sound | null = null;
let loseSound: Sound | null = null;
let menuBackgroundSound: Sound | null = null;
let level4BackgroundSound: Sound | null = null;
let level3BackgroundSound: Sound | null = null;
let level2BackgroundSound: Sound | null = null;
let level1BackgroundSound: Sound | null = null;
let arrowHitSound: Sound | null = null;
const bouncePool: Sound[] = [];

const loadSounds = () => {
  selectSound = new Sound('select.mp3', Sound.MAIN_BUNDLE, (error) => {
    if (error) console.log('Failed to load select.mp3:', error);
  });
  winSound = new Sound('win.mp3', Sound.MAIN_BUNDLE, (error) => {
    if (error) console.log('Failed to load win.mp3:', error);
  });
  loseSound = new Sound('lose.mp3', Sound.MAIN_BUNDLE, (error) => {
    if (error) console.log('Failed to load lose.mp3:', error);
  });
  menuBackgroundSound = new Sound('menubackground.mp3', Sound.MAIN_BUNDLE, (error) => {
    if (error) console.log('Failed to load menu-background.mp3:', error);
  });
  level4BackgroundSound = new Sound('level4background.mp3', Sound.MAIN_BUNDLE, (error) => {
    if (error) console.log('Failed to load level4-background.mp3:', error);
  });
  level3BackgroundSound = new Sound('level3background.mp3', Sound.MAIN_BUNDLE, (error) => {
    if (error) console.log('Failed to load level3background-espacio.mp3:', error);
  });
  level2BackgroundSound = new Sound('level2background.mp3', Sound.MAIN_BUNDLE, (error) => {
    if (error) console.log('Failed to load level2-background.mp3:', error);
  });
  level1BackgroundSound = new Sound('level1background.mp3', Sound.MAIN_BUNDLE, (error) => {
    if (error) console.log('Failed to load level1background-sea.mp3:', error);
  });
  arrowHitSound = new Sound('arrowhit.mp3', Sound.MAIN_BUNDLE, (error) => {
    if (error) console.log('Failed to load arrow-hit.mp3:', error);
  });

  menuBackgroundSound?.setNumberOfLoops(-1);
  level4BackgroundSound?.setNumberOfLoops(-1);
  level3BackgroundSound?.setNumberOfLoops(-1);
  level2BackgroundSound?.setNumberOfLoops(-1);
  level1BackgroundSound?.setNumberOfLoops(-1);
  menuBackgroundSound?.setVolume(0.3);
  level4BackgroundSound?.setVolume(0.1);
  level3BackgroundSound?.setVolume(0.1);
  level2BackgroundSound?.setVolume(0.1);
  level1BackgroundSound?.setVolume(0.1);
  arrowHitSound?.setVolume(1);

  for (let i = 0; i < 5; i++) {
    const bounce = new Sound('bounce.mp3', Sound.MAIN_BUNDLE, (error) => {
      if (error) console.log(`Failed to load bounce.mp3 #${i}:`, error);
    });
    bounce.setVolume(0.6);
    bouncePool.push(bounce);
  }
};

let bounceIndex = 0;
const playBounceSound = () => {
  if (bouncePool.length === 0) return;
  const sound = bouncePool[bounceIndex % bouncePool.length];
  bounceIndex++;
  if (!sound?.isLoaded()) return;
  sound.stop(() => {
    sound.play();
  });
};

const playSelectSound = () => selectSound?.play();
const playWinSound = () => {
  winSound?.play();
};
const playLoseSound = () => {
  loseSound?.play();
};

// === COMPONENTE GAME ===
const Game = (props: any) => {
  const level = props.level;
  const onWin = props.onWin;
  const onRestart = props.onRestart;
  const onBackToMenu = props.onBackToMenu;
  const isPaused = props.isPaused;
  const togglePause = props.togglePause;
  const onScoreUpdate = props.onScoreUpdate;

  const PADDLE_WIDTH = level.paddleWidth;
  const BALL_SIZE = level.ballSize;

  const [score, setScore] = useState(0);
  const [gameOver, setGameOver] = useState(false);
  const [hasWon, setHasWon] = useState(false);
  const [showResultScreen, setShowResultScreen] = useState(false);
  const [renderArrows, setRenderArrows] = useState<Arrow[]>([]);

  const ballX = useRef(new Animated.Value(width / 2)).current;
  const ballY = useRef(new Animated.Value(60)).current;
  const paddleX = useRef(new Animated.Value(width / 3 - PADDLE_WIDTH / 2)).current;

  // Estilos dinámicos para la temática de espacio en nivel 3
  const ballStyle = level.id === 3 ? { backgroundColor: '#FF4500', borderRadius: BALL_SIZE / 2 } : { backgroundColor: 'white' };
  const paddleStyle = level.id === 3 ? { backgroundColor: '#A9A9A9', borderRadius: 5, height: 15 } : { backgroundColor: 'white', borderRadius: 10 };

  // === SEGUNDA PELOTA (solo nivel 4) ===
  const ball2XRef = useRef<Animated.Value | null>(null);
  const ball2YRef = useRef<Animated.Value | null>(null);
  const position2Ref = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const velocity2Ref = useRef<{ x: number; y: number }>({ x: 0, y: 0 });

  useEffect(() => {
    if (level.id === 4) {
      const initialX = width / 2 - 40;
      const initialY = 60;
      const initialVelX = level.initialVelocity.x * (Math.random() > 0.5 ? 1 : -1);
      const initialVelY = level.initialVelocity.y;

      // Asignación con `as any` para evitar error de TypeScript
      ball2XRef.current = new Animated.Value(initialX) as any;
      ball2YRef.current = new Animated.Value(initialY) as any;
      position2Ref.current = { x: initialX, y: initialY };
      velocity2Ref.current = { x: initialVelX, y: initialVelY };
    }
  }, [level.id]);

  const positionRef = useRef({ x: width / 2, y: 40 });
  const velocityRef = useRef({ ...level.initialVelocity });

  const paddleXRef = useRef(width / 2 - PADDLE_WIDTH / 2);
  const arrowIdRef = useRef(0);
  const lastArrowTime = useRef(Date.now());
  const arrowsRef = useRef<Arrow[]>([]);

  const touchResponder = PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onMoveShouldSetPanResponder: () => true,
    onPanResponderMove: (evt, _gestureState) => {
      if (showResultScreen || isPaused) return;
      const newX = evt.nativeEvent.pageX - PADDLE_WIDTH / 2;
      const boundedX = Math.max(0, Math.min(newX, width - PADDLE_WIDTH));
      paddleX.setValue(boundedX);
    },
  });

  useEffect(() => {
    const id = paddleX.addListener(({ value }) => {
      paddleXRef.current = value;
    });
    return () => paddleX.removeListener(id);
  }, [paddleX]);

  useEffect(() => {
    if (isPaused || gameOver || hasWon) return;

    let lastTime = Date.now();
    const gameLoop = setInterval(() => {
      const now = Date.now();
      const dt = (now - lastTime) / 1000;
      lastTime = now;

      if (level.hasMovingArrows) {
        const timeSinceLastArrow = now - lastArrowTime.current;
        if (timeSinceLastArrow >= 6000) {
          lastArrowTime.current = now;
          const newArrows = Array.from({ length: 3 }, (_, i) => ({
            id: arrowIdRef.current++,
            x: width,
            y: 80 + i * 120,
          }));
          arrowsRef.current.push(...newArrows);
        }

        arrowsRef.current = arrowsRef.current
          .map(arrow => ({ ...arrow, x: arrow.x - 200 * dt }))
          .filter(arrow => arrow.x > -50);
      }

      // === Movimiento pelota principal ===
      let newX = positionRef.current.x + velocityRef.current.x * dt;
      let newY = positionRef.current.y + velocityRef.current.y * dt;

      if (newX <= 0) {
        newX = 0;
        velocityRef.current.x *= -1;
        playBounceSound();
      } else if (newX + BALL_SIZE >= width) {
        newX = width - BALL_SIZE;
        velocityRef.current.x *= -1;
        playBounceSound();
      }

      if (newY <= 0) {
        newY = 0;
        velocityRef.current.y *= -1;
        playBounceSound();
      }

      if (level.hasMovingArrows && arrowsRef.current.length > 0) {
        const ballLeft = newX;
        const ballRight = newX + BALL_SIZE;
        const ballTop = newY;
        const ballBottom = newY + BALL_SIZE;

        for (const arrow of arrowsRef.current) {
          const arrowLeft = arrow.x;
          const arrowRight = arrow.x + 40;
          const arrowTop = arrow.y;
          const arrowBottom = arrow.y + 20;

          if (
            ballRight > arrowLeft &&
            ballLeft < arrowRight &&
            ballBottom > arrowTop &&
            ballTop < arrowBottom
          ) {
            arrowHitSound?.stop(() => {
              arrowHitSound?.play();
            });

            const currentSpeed = Math.sqrt(
              velocityRef.current.x ** 2 + velocityRef.current.y ** 2
            );
            const speedFactor = 1.3;
            const randomAngle = (Math.random() - 0.5) * (Math.PI / 1.5);

            velocityRef.current.x = Math.cos(randomAngle) * currentSpeed * speedFactor;
            velocityRef.current.y = Math.sin(randomAngle) * currentSpeed * speedFactor;

            if (level.id === 4) {
              const newSpeed = Math.sqrt(
                velocityRef.current.x ** 2 + velocityRef.current.y ** 2
              );
              if (newSpeed > MAX_SPEED_LEVEL4) {
                const ratio = MAX_SPEED_LEVEL4 / newSpeed;
                velocityRef.current.x *= ratio;
                velocityRef.current.y *= ratio;
              }
            }

            if (velocityRef.current.y < 0) {
              newY = arrowTop - BALL_SIZE - 1;
            } else {
              newY = arrowBottom + 1;
            }

            arrowsRef.current = arrowsRef.current.filter(a => a.id !== arrow.id);
            break;
          }
        }
      }

      const paddleLeft = paddleXRef.current;
      const paddleRight = paddleXRef.current + PADDLE_WIDTH;
      const ballBottom = newY + BALL_SIZE;
      const ballCenterX = newX + BALL_SIZE / 2;

      if (
        velocityRef.current.y > 0 &&
        ballBottom >= PADDLE_Y &&
        ballBottom - velocityRef.current.y * dt <= PADDLE_Y + 20
      ) {
        if (ballCenterX >= paddleLeft && ballCenterX <= paddleRight) {
          const impact = (ballCenterX - (paddleLeft + PADDLE_WIDTH / 2)) / (PADDLE_WIDTH / 2);
          const maxAngle = Math.PI / 3;
          const bounceAngle = impact * maxAngle;

          let speed = Math.sqrt(
            velocityRef.current.x ** 2 + velocityRef.current.y ** 2
          ) * 1.02;

          velocityRef.current.x = Math.sin(bounceAngle) * speed;
          velocityRef.current.y = -Math.abs(Math.cos(bounceAngle) * speed);

          if (level.id === 4) {
            const currentSpeed = Math.sqrt(
              velocityRef.current.x ** 2 + velocityRef.current.y ** 2
            );
            if (currentSpeed > MAX_SPEED_LEVEL4) {
              const ratio = MAX_SPEED_LEVEL4 / currentSpeed;
              velocityRef.current.x *= ratio;
              velocityRef.current.y *= ratio;
            }
          }

          const newScore = score + 1;
          setScore(newScore);
          onScoreUpdate(newScore);
          playBounceSound();

          if (newScore >= level.targetScore) {
            setHasWon(true);
            setShowResultScreen(true);
            playWinSound();
            return;
          }

          newY = PADDLE_Y - BALL_SIZE - 1;
        }
      }

      if (newY > height) {
        setGameOver(true);
        setShowResultScreen(true);
        playLoseSound();
        return;
      }

      positionRef.current.x = newX;
      positionRef.current.y = newY;
      ballX.setValue(newX);
      ballY.setValue(newY);

      // === MOVIMIENTO SEGUNDA PELOTA (solo nivel 4) ===
      if (level.id === 4 && ball2XRef.current && ball2YRef.current) {
        let newX2 = position2Ref.current.x + velocity2Ref.current.x * dt;
        let newY2 = position2Ref.current.y + velocity2Ref.current.y * dt;

        if (newX2 <= 0) {
          newX2 = 0;
          velocity2Ref.current.x *= -1;
          playBounceSound();
        } else if (newX2 + BALL_SIZE >= width) {
          newX2 = width - BALL_SIZE;
          velocity2Ref.current.x *= -1;
          playBounceSound();
        }

        if (newY2 <= 0) {
          newY2 = 0;
          velocity2Ref.current.y *= -1;
          playBounceSound();
        }

        if (level.hasMovingArrows && arrowsRef.current.length > 0) {
          const ballLeft2 = newX2;
          const ballRight2 = newX2 + BALL_SIZE;
          const ballTop2 = newY2;
          const ballBottom2 = newY2 + BALL_SIZE;

          for (const arrow of arrowsRef.current) {
            const arrowLeft = arrow.x;
            const arrowRight = arrow.x + 40;
            const arrowTop = arrow.y;
            const arrowBottom = arrow.y + 20;

            if (
              ballRight2 > arrowLeft &&
              ballLeft2 < arrowRight &&
              ballBottom2 > arrowTop &&
              ballTop2 < arrowBottom
            ) {
              arrowHitSound?.stop(() => arrowHitSound?.play());

              const currentSpeed2 = Math.sqrt(
                velocity2Ref.current.x ** 2 + velocity2Ref.current.y ** 2
              );
              const speedFactor = 1.3;
              const randomAngle = (Math.random() - 0.5) * (Math.PI / 1.5);

              velocity2Ref.current.x = Math.cos(randomAngle) * currentSpeed2 * speedFactor;
              velocity2Ref.current.y = Math.sin(randomAngle) * currentSpeed2 * speedFactor;

              const newSpeed2 = Math.sqrt(
                velocity2Ref.current.x ** 2 + velocity2Ref.current.y ** 2
              );
              if (newSpeed2 > MAX_SPEED_LEVEL4) {
                const ratio = MAX_SPEED_LEVEL4 / newSpeed2;
                velocity2Ref.current.x *= ratio;
                velocity2Ref.current.y *= ratio;
              }

              if (velocityRef.current.y < 0) {
                newY2 = arrowTop - BALL_SIZE - 1;
              } else {
                newY2 = arrowBottom + 1;
              }

              arrowsRef.current = arrowsRef.current.filter(a => a.id !== arrow.id);
              break;
            }
          }
        }

        const ballBottom2 = newY2 + BALL_SIZE;
        const ballCenterX2 = newX2 + BALL_SIZE / 2;

        if (
          velocity2Ref.current.y > 0 &&
          ballBottom2 >= PADDLE_Y &&
          ballBottom2 - velocity2Ref.current.y * dt <= PADDLE_Y + 20
        ) {
          if (ballCenterX2 >= paddleLeft && ballCenterX2 <= paddleRight) {
            const impact = (ballCenterX2 - (paddleLeft + PADDLE_WIDTH / 2)) / (PADDLE_WIDTH / 2);
            const maxAngle = Math.PI / 3;
            const bounceAngle = impact * maxAngle;

            let speed2 = Math.sqrt(
              velocity2Ref.current.x ** 2 + velocity2Ref.current.y ** 2
            ) * 1.02;

            velocity2Ref.current.x = Math.sin(bounceAngle) * speed2;
            velocity2Ref.current.y = -Math.abs(Math.cos(bounceAngle) * speed2);

            const currentSpeed2 = Math.sqrt(
              velocity2Ref.current.x ** 2 + velocity2Ref.current.y ** 2
            );
            if (currentSpeed2 > MAX_SPEED_LEVEL4) {
              const ratio = MAX_SPEED_LEVEL4 / currentSpeed2;
              velocity2Ref.current.x *= ratio;
              velocity2Ref.current.y *= ratio;
            }

            const newScore = score + 1;
            setScore(newScore);
            onScoreUpdate(newScore);
            playBounceSound();

            if (newScore >= level.targetScore) {
              setHasWon(true);
              setShowResultScreen(true);
              playWinSound();
              return;
            }

            newY2 = PADDLE_Y - BALL_SIZE - 1;
          }
        }

        if (newY2 > height) {
          setGameOver(true);
          setShowResultScreen(true);
          playLoseSound();
          return;
        }

        position2Ref.current.x = newX2;
        position2Ref.current.y = newY2;
        ball2XRef.current.setValue(newX2);
        ball2YRef.current.setValue(newY2);
      }

      setRenderArrows([...arrowsRef.current]);
    }, 16);

    return () => clearInterval(gameLoop);
  }, [isPaused, gameOver, hasWon, score, level, PADDLE_WIDTH, ballX, ballY, onScoreUpdate]);

  const handleRestart = () => {
    onRestart();
  };

  const handleNext = () => {
    onWin();
  };

  const handleBackToMenu = () => {
    onBackToMenu();
  };

  return (
    <View style={styles.gameContainer}>
      {/* ===== FONDO NIVEL 1 ===== */}
      {level.id === 1 && (
        <Image
          source={require('./assets/fondo-nivel1.png')}
          style={StyleSheet.absoluteFill}
          resizeMode="cover"
        />
      )}

      {level.id === 2 && (
        <Image
          source={require('./assets/fondo-nivel2.jpg')}
          style={StyleSheet.absoluteFill}
          resizeMode="cover"
        />
      )}

      {level.id === 3 && (
        <Image
          source={require('./assets/fondo-nivel3-espacio.jpg')}
          style={StyleSheet.absoluteFill}
          resizeMode="cover"
        />
      )}

      {level.id === 4 && (
        <Image
          source={require('./assets/fondo-nivel4.png')}
          style={StyleSheet.absoluteFill}
          resizeMode="cover"
        />
      )}
      
      <View {...touchResponder.panHandlers} style={StyleSheet.absoluteFillObject}>
        {/* Pelota principal */}
        {level.id === 1 ? (
          <Animated.Image
            source={require('./assets/pelota-nivel1.png')}
            style={{
              position: 'absolute',
              width: BALL_SIZE,
              height: BALL_SIZE,
              left: ballX,
              top: ballY,
              borderRadius: BALL_SIZE / 2,
            }}
            resizeMode="contain"
          />
        ) 
         : level.id === 2 ? (
          <Animated.Image
            source={require('./assets/pelota-nivel2.png')}
            style={{
              position: 'absolute',
              width: BALL_SIZE,
              height: BALL_SIZE,
              left: ballX,
              top: ballY,
              borderRadius: BALL_SIZE / 2,
            }}
            resizeMode="contain"
          />
        ) 
        : level.id === 3 ? (
          <Animated.Image
            source={require('./assets/pelota-nivel3.png')}
            style={{
              position: 'absolute',
              width: BALL_SIZE,
              height: BALL_SIZE,
              left: ballX,
              top: ballY,
              borderRadius: BALL_SIZE / 2,
            }}
            resizeMode="contain"
          />
        ) : (
          <Animated.View style={[styles.ball, ballStyle, { left: ballX, top: ballY, width: BALL_SIZE, height: BALL_SIZE, borderRadius: BALL_SIZE / 2 }]} />
        )}

        {/* Segunda pelota morada (solo nivel 4) */}
        {level.id === 4 && ball2XRef.current && ball2YRef.current && (
          <Animated.View
            style={[
              styles.ballPurple,
              { left: ball2XRef.current, top: ball2YRef.current, width: BALL_SIZE, height: BALL_SIZE, borderRadius: BALL_SIZE / 2 }
            ]}
          />
        )}

        <Animated.View
          style={[
            styles.paddle,
            paddleStyle,
            { left: paddleX, top: PADDLE_Y, width: PADDLE_WIDTH },
          ]}
        />

        {level.hasMovingArrows &&
          renderArrows.map(arrow => (
            <Image
              key={arrow.id}
              source={require('./assets/flecha.png')}
              style={[
                styles.arrowImage,
                { left: arrow.x, top: arrow.y }
              ]}
              resizeMode="contain"
            />
          ))}

        {/* Elementos decorativos para nivel 3 (espacio) */}
       
      </View>

      {isPaused && (
        <View style={styles.overlay}>
          <Text style={styles.resultMessage}>Pausa</Text>
          <View style={styles.buttonRow}>
            <Pressable onPress={togglePause} style={styles.continueButton}>
              <Text style={styles.buttonText}>Continuar</Text>
            </Pressable>
            <Pressable onPress={handleBackToMenu} style={[styles.continueButton, styles.menuButton]}>
              <Text style={styles.buttonText}>Volver al menu</Text>
            </Pressable>
          </View>
        </View>
      )}

      {showResultScreen && (
        <View style={styles.overlay}>
          <Text style={styles.resultMessage}>
            {hasWon ? 'Level completed!' : 'Game over!'}
          </Text>
          <View style={styles.buttonRow}>
            <Pressable onPress={handleRestart} style={[styles.continueButton, styles.restartButton]}>
              <Text style={styles.buttonText}>Restart Level</Text>
            </Pressable>
            {hasWon ? (
              level.id < LEVELS.length ? (
                <Pressable onPress={handleNext} style={[styles.continueButton, styles.nextButton]}>
                  <Text style={styles.buttonText}>Next Level</Text>
                </Pressable>
              ) : null
            ) : (
              <Pressable onPress={handleBackToMenu} style={[styles.continueButton, styles.menuButton]}>
                <Text style={styles.buttonText}>Back to Menu</Text>
              </Pressable>
            )}
          </View>
        </View>
      )}
    </View>
  );
};

// === COMPONENTE PRINCIPAL ===
export default function PongModal() {
  const [modalVisible, setModalVisible] = useState(true);
  const [currentScreen, setCurrentScreen] = useState<'start' | 'levelSelect' | 'playing'>('start');
  const [selectedLevel, setSelectedLevel] = useState<Level | null>(null);
  const [unlockedLevels, setUnlockedLevels] = useState<number[]>([1]);
  const [gameKey, setGameKey] = useState(0);
  const [currentScore, setCurrentScore] = useState(0);
  const [isPaused, setIsPaused] = useState(false);

  useEffect(() => {
    loadSounds();

    const loadUnlockedLevels = async () => {
      try {
        const saved = await AsyncStorage.getItem('pong_unlocked_levels');
        if (saved) {
          const levels = JSON.parse(saved);
          setUnlockedLevels(levels);
        }
      } catch (e) {
        console.warn('Failed to load unlocked levels:', e);
      }
    };

    loadUnlockedLevels();

    menuBackgroundSound?.play();

    return () => {
      menuBackgroundSound?.stop();
      level4BackgroundSound?.stop();
      level3BackgroundSound?.stop();
      level2BackgroundSound?.stop();
      level1BackgroundSound?.stop();
      [
        selectSound,
        winSound,
        loseSound,
        menuBackgroundSound,
        level4BackgroundSound,
        level3BackgroundSound,
        level2BackgroundSound,
        level1BackgroundSound,
        arrowHitSound,
      ].forEach(s => s?.release());
      bouncePool.forEach(sound => sound.release());
    };
  }, []);

  const togglePause = () => {
    setIsPaused(prev => !prev);
  };

  const updateScore = (score: number) => {
    setCurrentScore(score);
  };

  const startGame = (level: Level) => {
    playSelectSound();
    menuBackgroundSound?.stop();
    if (level.id === 4) {
      level4BackgroundSound?.play();
    }
    if (level.id === 3) {
      level3BackgroundSound?.play();
    }
    if (level.id === 2) {
      level2BackgroundSound?.play();
    }
    if (level.id === 1) {
      level1BackgroundSound?.play();
    }
    setSelectedLevel(level);
    setCurrentScreen('playing');
    setGameKey(prev => prev + 1);
    setCurrentScore(0);
    setIsPaused(false);
  };

  const backToLevelSelect = () => {
    level4BackgroundSound?.stop();
    level3BackgroundSound?.stop();
    level2BackgroundSound?.stop();
    level1BackgroundSound?.stop();
    menuBackgroundSound?.play();
    setCurrentScreen('levelSelect');
    setSelectedLevel(null);
    setIsPaused(false);
  };

  const handleWin = () => {
    const nextLevel = (selectedLevel?.id || 0) + 1;
    if (nextLevel <= 4 && !unlockedLevels.includes(nextLevel)) {
      const newUnlocked = [...unlockedLevels, nextLevel];
      setUnlockedLevels(newUnlocked);
      AsyncStorage.setItem('pong_unlocked_levels', JSON.stringify(newUnlocked));
    }
    backToLevelSelect();
  };

  const handleGameOver = () => {
    backToLevelSelect();
  };

  const handleRestart = () => {
    setGameKey(prev => prev + 1);
    setCurrentScore(0);
    setIsPaused(false);
  };

  const handleBackToMenu = () => {
    backToLevelSelect();
  };

  const closeModal = () => {
    menuBackgroundSound?.stop();
    level4BackgroundSound?.stop();
    level3BackgroundSound?.stop();
    level2BackgroundSound?.stop();
    level1BackgroundSound?.stop();
    setModalVisible(false);
  };

  return (
    <SafeAreaView style={outerStyles.fullContainer}>
      <Modal
        animationType="slide"
        visible={modalVisible}
        onRequestClose={closeModal}
      >
        <SafeAreaView style={outerStyles.modalContainer}>
          {currentScreen === 'start' && (
            <View style={styles.startScreen}>
              <Image
                source={require('./assets/pongini.png')}
                style={styles.backgroundImage}
                resizeMode="cover"
              />
              <Pressable
                onPress={() => setCurrentScreen('levelSelect')}
                style={styles.playButton}
              >
                <Text style={styles.playButtonText}>Jugar</Text>
              </Pressable>
            </View>
          )}

          {currentScreen === 'levelSelect' && (
            <>
              <View style={outerStyles.modalHeader}>
                <Text style={outerStyles.modalTitle}>Selecciona un nivel</Text>
              </View>
              <View style={styles.levelMenu}>
                {LEVELS.map((level) => {
                  const isUnlocked = unlockedLevels.includes(level.id);
                  return (
                    <Pressable
                      key={level.id}
                      onPress={() => {
                        if (isUnlocked) {
                          startGame(level);
                        }
                      }}
                      disabled={!isUnlocked}
                      style={[
                        styles.levelButton,
                        !isUnlocked && styles.levelButtonDisabled,
                      ]}
                    >
                      <Text style={styles.levelText}>
                        {level.name} {!isUnlocked ? '(Locked)' : ''}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </>
          )}

          {currentScreen === 'playing' && selectedLevel && (
            <>
              <View style={outerStyles.modalHeader}>
                <Text style={outerStyles.modalTitle}>{selectedLevel.name}</Text>
                <Text style={styles.scoreHeader}>Puntos: {currentScore}</Text>
                <View style={styles.headerButtons}>
                  <Pressable onPress={togglePause} style={styles.pauseButtonSmall}>
                    <Text style={styles.pauseText}>⏸</Text>
                  </Pressable>
                  <Pressable onPress={handleBackToMenu} style={styles.backButtonSmall}>
                    <Text style={styles.backText}>←</Text>
                  </Pressable>
                </View>
              </View>
              <View key={gameKey} style={styles.gameContainer}>
                <Game
                  level={selectedLevel}
                  onWin={handleWin}
                  onGameOver={handleGameOver}
                  onRestart={handleRestart}
                  onBackToMenu={handleBackToMenu}
                  isPaused={isPaused}
                  togglePause={togglePause}
                  onScoreUpdate={updateScore}
                />
              </View>
            </>
          )}
        </SafeAreaView>
      </Modal>
    </SafeAreaView>
  );
}

// === ESTILOS ===
const outerStyles = StyleSheet.create({
  fullContainer: { flex: 1 },
  modalContainer: { flex: 1, backgroundColor: '#041026' },
  modalHeader: {
    height: 64,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    backgroundColor: '#000',
  },
  modalTitle: { color: 'white', fontSize: 18, fontWeight: '700' },
});

const styles = StyleSheet.create({
  gameContainer: {
    flex: 1,
    backgroundColor: 'black',
  },
  ball: {
    position: 'absolute',
  },
  ballPurple: {
    position: 'absolute',
    backgroundColor: 'purple',
  },
  arrowImage: {
    position: 'absolute',
    width: 40,
    height: 20,
  },
  paddle: {
    position: 'absolute',
    height: 20,
    borderRadius: 10,
  },
  scoreHeader: {
    color: 'white',
    fontSize: 16,
    fontWeight: 'bold',
  },
  headerButtons: {
    flexDirection: 'row',
    gap: 8,
  },
  pauseButtonSmall: {
    backgroundColor: 'rgba(255,255,255,0.2)',
    width: 32,
    height: 32,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
  },
  pauseText: {
    color: 'white',
    fontSize: 16,
  },
  backButtonSmall: {
    backgroundColor: 'rgba(255,255,255,0.2)',
    width: 32,
    height: 32,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
  },
  backText: {
    color: 'white',
    fontSize: 16,
  },
  overlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.8)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  resultMessage: { color: 'white', fontSize: 28, marginBottom: 20 },
  buttonRow: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 20,
    flexWrap: 'wrap',
    justifyContent: 'center',
  },
  continueButton: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 10,
    minWidth: 140,
    alignItems: 'center',
  },
  buttonText: { color: 'white', fontSize: 16, fontWeight: 'bold' },
  restartButton: { backgroundColor: '#4A5568' },
  nextButton: { backgroundColor: '#38A169' },
  menuButton: { backgroundColor: '#E53E3E' },
  levelMenu: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  levelButton: {
    backgroundColor: '#333',
    width: '80%',
    paddingVertical: 15,
    borderRadius: 10,
    marginVertical: 8,
    alignItems: 'center',
  },
  levelButtonDisabled: { opacity: 0.5 },
  levelText: { color: 'white', fontSize: 18, fontWeight: '600' },
  startScreen: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#000',
  },
  backgroundImage: {
    position: 'absolute',
    width: '100%',
    height: '100%',
  },
//////////////////////////////////BOTON DE INICIO//////////////////////////////////
playButton: {
  backgroundColor: '#C4473A', // Rojo del paddle
  paddingHorizontal: 48,
  paddingVertical: 16,
  borderRadius: 16,
  borderWidth: 3,
  borderColor: '#D4A85F', // Oro para remarcar
  elevation: 10,
  marginTop: 200,

  // Sombra dorada suave
  shadowColor: '#D4A85F',
  shadowOffset: { width: 0, height: 3 },
  shadowOpacity: 0.45,
  shadowRadius: 6,
},

playButtonText: {
  color: '#FFF',
  fontSize: 24,
  fontWeight: 'bold',

  // Sombra ligera para resaltar el texto
  textShadowColor: '#8C6B32', // Oro oscuro
  textShadowOffset: { width: 1, height: 1 },
  textShadowRadius: 3,
},

});