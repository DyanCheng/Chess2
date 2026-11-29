// ============================================================
// ChessSquare - Individual board square with piece
// ============================================================

import React, { useMemo, useRef, useEffect } from 'react';
import { TouchableOpacity, Text, StyleSheet, Animated, View } from 'react-native';

import { useAppTheme } from '../../hooks/useAppTheme';
import { FONT_SIZES } from '../../constants/theme';
import { ChessPiece } from '../../types/chess';
import { PIECE_SYMBOLS } from '../../constants/chess';
import { toAlgebraic } from '../../utils/chessUtils';

interface ChessSquareProps {
  row: number;
  col: number;
  piece: ChessPiece | null;
  isLight: boolean;
  isSelected: boolean;
  isValidMove: boolean;
  isEffectSquare?: boolean;
  isFogged?: boolean;
  isLastMove: boolean;
  isCapture: boolean;
  size: number;
  onPress: () => void;
}

export const ChessSquare: React.FC<ChessSquareProps> = React.memo(({
  row,
  col,
  piece,
  isLight,
  isSelected,
  isValidMove,
  isEffectSquare = false,
  isFogged = false,
  isLastMove,
  isCapture,
  size,
  onPress,
}) => {
  const { legacyColors: COLORS } = useAppTheme();
  const styles = useMemo(() => makeStyles(COLORS), [COLORS]);
  const scaleAnim = useRef(new Animated.Value(1)).current;
  const pieceScaleAnim = useRef(new Animated.Value(piece ? 1 : 0)).current;

  // Animate piece appearance
  useEffect(() => {
    if (piece) {
      Animated.spring(pieceScaleAnim, {
        toValue: 1,
        useNativeDriver: true,
        tension: 200,
        friction: 12,
      }).start();
    } else {
      pieceScaleAnim.setValue(0);
    }
  }, [piece?.id]);

  const handlePressIn = () => {
    Animated.spring(scaleAnim, {
      toValue: 0.9,
      useNativeDriver: true,
      tension: 300,
      friction: 10,
    }).start();
  };

  const handlePressOut = () => {
    Animated.spring(scaleAnim, {
      toValue: 1,
      useNativeDriver: true,
      tension: 300,
      friction: 10,
    }).start();
  };

  const getBackgroundColor = () => {
    if (isSelected) return COLORS.boardHighlight;
    return isLight ? COLORS.boardLight : COLORS.boardDark;
  };

  const getPieceSymbol = () => {
    if (!piece) return null;
    return PIECE_SYMBOLS[piece.type][piece.color];
  };

  const getPieceShadowColor = () => {
    if (!piece) return 'transparent';
    return piece.color === 'white' ? 'rgba(0,0,0,0.3)' : 'rgba(0,0,0,0.5)';
  };

  return (
    <TouchableOpacity
      accessibilityRole="button"
      accessibilityLabel={isFogged
        ? `Ô ${toAlgebraic({ row, col })}, ngoài tầm nhìn`
        : `Ô ${toAlgebraic({ row, col })}`}
      activeOpacity={0.8}
      onPress={onPress}
      onPressIn={handlePressIn}
      onPressOut={handlePressOut}
      style={[
        styles.square,
        {
          width: size,
          height: size,
          backgroundColor: getBackgroundColor(),
        },
      ]}
    >
      {/* Selected highlight glow */}
      {isSelected && (
        <View style={[styles.selectedOverlay, { width: size, height: size }]} />
      )}

      {isLastMove && (
        <View
          pointerEvents="none"
          style={[styles.lastMoveOverlay, { width: size, height: size }]}
        />
      )}
      {isEffectSquare && (
        <View
          pointerEvents="none"
          style={[styles.effectOverlay, { width: size, height: size }]}
        />
      )}

      {/* Chess piece */}
      {piece && (
        <Animated.View
          style={[
            styles.pieceContainer,
            {
              transform: [
                { scale: Animated.multiply(scaleAnim, pieceScaleAnim) },
              ],
            },
          ]}
        >
          <Text
            style={[
              styles.pieceText,
              {
                fontSize: size * 0.7,
                color: piece.color === 'white' ? '#FEFEFE' : '#1A1A2E',
                textShadowColor: getPieceShadowColor(),
                textShadowOffset: { width: 1, height: 2 },
                textShadowRadius: 3,
              },
            ]}
          >
            {getPieceSymbol()}
          </Text>
        </Animated.View>
      )}

      {isFogged && (
        <View
          pointerEvents="none"
          style={[styles.fogOverlay, { width: size, height: size }]}
        >
          <Text style={[styles.fogMark, { fontSize: size * 0.25 }]}>···</Text>
        </View>
      )}

      {/* Valid move indicator */}
      {isValidMove && !isCapture && (
        <View style={[styles.validMoveIndicator, { width: size * 0.3, height: size * 0.3 }]} />
      )}

      {/* Capture indicator (ring) */}
      {isCapture && (
        <View
          style={[
            styles.captureIndicator,
            {
              width: size - 4,
              height: size - 4,
              borderRadius: (size - 4) / 2,
            },
          ]}
        />
      )}
    </TouchableOpacity>
  );
});

const makeStyles = (COLORS: ReturnType<typeof useAppTheme>["legacyColors"]) => StyleSheet.create({
  square: {
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  selectedOverlay: {
    position: 'absolute',
    backgroundColor: COLORS.boardHighlight,
  },
  lastMoveOverlay: {
    position: 'absolute',
    borderWidth: 2,
    borderColor: COLORS.accent,
    opacity: 0.65,
  },
  effectOverlay: {
    position: 'absolute',
    borderWidth: 3,
    borderColor: COLORS.accentLight,
    backgroundColor: 'rgba(124, 58, 237, 0.18)',
  },
  fogOverlay: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(11, 16, 32, 0.88)',
  },
  fogMark: {
    color: 'rgba(255, 255, 255, 0.55)',
    fontWeight: '700',
    letterSpacing: 2,
  },
  pieceContainer: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  pieceText: {
    lineHeight: undefined,
  },
  validMoveIndicator: {
    position: 'absolute',
    borderRadius: 999,
    backgroundColor: COLORS.boardValidMove,
  },
  captureIndicator: {
    position: 'absolute',
    borderWidth: 3,
    borderColor: COLORS.boardValidMove,
    backgroundColor: 'transparent',
  },
});
