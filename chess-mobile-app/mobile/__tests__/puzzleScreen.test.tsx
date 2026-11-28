import React from 'react';
import { fireEvent, render, waitFor } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { apiService } from '../src/services/api/apiService';
import PuzzleScreen from '../src/screens/puzzle/PuzzleScreen';

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

jest.mock('../src/store/authStore', () => ({
  useAuthStore: (selector: (state: {
    isAuthenticated: boolean;
    isGuest: boolean;
    userId: string;
    exitGuestMode: jest.Mock;
  }) => unknown) => selector({
    isAuthenticated: true,
    isGuest: false,
    userId: 'test-user',
    exitGuestMode: jest.fn(),
  }),
}));

jest.mock('../src/services/api/apiService', () => ({
  apiService: {
    getPuzzleProgress: jest.fn(),
    getPuzzleCatalog: jest.fn(),
    completePuzzle: jest.fn(),
  },
}));

const puzzleCatalog = {
  puzzles: [
    {
      id: 'mate-in-one-1',
      chapter: 1,
      chapterTitle: 'Phối hợp Hậu và Tượng',
      title: 'Chiếu hết trong một nước',
      theme: 'Chiếu hết phối hợp',
      difficulty: 'Dễ' as const,
      fen: '3qk3/5ppp/8/7Q/2B5/8/8/4K3 w - - 0 1',
      solution: 'h5f7',
      prompt: 'Tìm nước chiếu hết của Trắng.',
      hint: 'Hậu có thể bắt quân f7.',
      requiresCheckmate: true,
    },
    {
      id: 'mate-in-one-2',
      chapter: 2,
      chapterTitle: 'Khóa đường thoát',
      title: 'Chiếu hết hàng cuối',
      theme: 'Hậu khóa đường thoát',
      difficulty: 'Dễ' as const,
      fen: '5K1k/8/3Q4/p3p3/8/8/8/8 w - - 0 1',
      solution: 'd6h6',
      prompt: 'Dùng Hậu để chiếu hết.',
      hint: 'Tìm đường chiếu từ hàng ngang.',
      requiresCheckmate: true,
    },
  ],
};

const initialProgress = {
  today: '2026-11-16',
  dailyPuzzleId: 'mate-in-one-1',
  completedPuzzleIds: [],
  unlockedPuzzleId: 'mate-in-one-1',
  currentStreak: 0,
  bestStreak: 0,
  lastDailySolvedOn: null,
};

const completedFirstPuzzle = {
  ...initialProgress,
  dailyPuzzleId: 'mate-in-one-2',
  completedPuzzleIds: ['mate-in-one-1'],
  unlockedPuzzleId: 'mate-in-one-2',
};

const renderScreen = () => render(
  <SafeAreaProvider
    initialMetrics={{
      frame: { x: 0, y: 0, width: 390, height: 844 },
      insets: { top: 0, right: 0, bottom: 0, left: 0 },
    }}
  >
    <PuzzleScreen />
  </SafeAreaProvider>,
);

beforeEach(() => {
  jest.clearAllMocks();
  jest.mocked(apiService.getPuzzleProgress).mockResolvedValue({
    data: initialProgress,
    error: null,
    status: 200,
  });
  jest.mocked(apiService.getPuzzleCatalog).mockResolvedValue({
    data: puzzleCatalog,
    error: null,
    status: 200,
  });
  jest.mocked(apiService.completePuzzle).mockResolvedValue({
    data: completedFirstPuzzle,
    error: null,
    status: 200,
  });
});

test('loads account progress and opens the daily puzzle', async () => {
  const { getByRole, getByText } = renderScreen();

  await waitFor(() => expect(apiService.getPuzzleProgress).toHaveBeenCalled());
  fireEvent.press(getByRole('button', { name: /BẮT ĐẦU GIẢI CỜ/ }));

  expect(getByText('NHIỆM VỤ')).toBeTruthy();
  expect(getByText('Thoát bài')).toBeTruthy();
});

test('completing an unlocked puzzle saves it and advances to the newly unlocked puzzle', async () => {
  const { getByRole, getByText, getByTestId, getByLabelText } = renderScreen();

  await waitFor(() => expect(getByRole('button', {
    name: 'Chương 1: Chiếu hết trong một nước, đã mở khóa',
  })).toBeTruthy());
  expect(
    getByRole('button', { name: 'Chương 2: Chiếu hết hàng cuối, chưa mở khóa' })
      .props.accessibilityState.disabled,
  ).toBe(true);

  fireEvent.press(getByRole('button', {
    name: 'Chương 1: Chiếu hết trong một nước, đã mở khóa',
  }));
  fireEvent(getByTestId('puzzle-board-area'), 'layout', {
    nativeEvent: { layout: { width: 340, height: 340 } },
  });
  fireEvent.press(getByLabelText('Ô h5'));
  fireEvent.press(getByLabelText('Ô f7'));

  await waitFor(() => expect(apiService.completePuzzle).toHaveBeenCalledWith(
    'mate-in-one-1',
    'h5f7',
    false,
  ));
  fireEvent.press(getByRole('button', { name: /Bài tiếp theo/ }));

  expect(getByText('CHƯƠNG 2/12 · DỄ')).toBeTruthy();
  expect(getByText('Thoát bài')).toBeTruthy();
});
