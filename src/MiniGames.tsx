import React, { useState } from 'react';

interface Props {
  sendMove: (board: string[], nextPlayer: string) => void;
  incomingBoard?: string[];
  incomingNext?: string;
  opponentName: string;
  onClose: () => void;
}

export function TicTacToe({ sendMove, incomingBoard, incomingNext, opponentName, onClose }: Props) {
  const [board, setBoard] = useState<string[]>(incomingBoard || Array(9).fill(''));
  const [nextPlayer, setNextPlayer] = useState<string>(incomingNext || 'X');
  const [mySymbol] = useState<'X' | 'O'>('X');
  const [opponentSymbol] = useState<'X' | 'O'>('O');

  React.useEffect(() => {
    if (incomingBoard) setBoard(incomingBoard);
    if (incomingNext) setNextPlayer(incomingNext);
  }, [incomingBoard, incomingNext]);

  const winner = calculateWinner(board);

  const handleClick = (idx: number) => {
    if (board[idx] || winner) return;
    if (nextPlayer !== mySymbol) return;
    const newBoard = [...board];
    newBoard[idx] = mySymbol;
    setBoard(newBoard);
    const newNext = opponentSymbol;
    setNextPlayer(newNext);
    sendMove(newBoard, newNext);
  };

  const reset = () => {
    const empty = Array(9).fill('');
    setBoard(empty);
    setNextPlayer('X');
    sendMove(empty, 'X');
  };

  return (
    <div className="mini-game">
      <div className="mini-game-header">
        <span>⭕ Крестики-нолики с {opponentName}</span>
        <button className="circle-btn gray" onClick={onClose}>✕</button>
      </div>
      <div className="mini-game-status">
        {winner === 'X' && '🏆 Вы победили!'}
        {winner === 'O' && '😢 Вы проиграли'}
        {winner === 'draw' && '🤝 Ничья'}
        {!winner && (nextPlayer === mySymbol ? '🟢 Ваш ход' : '⏳ Ход соперника')}
      </div>
      <div className="mini-game-board">
        {board.map((cell, i) => (
          <button key={i} className="mini-game-cell" onClick={() => handleClick(i)}>
            {cell === 'X' ? '❌' : cell === 'O' ? '⭕' : ''}
          </button>
        ))}
      </div>
      {winner && <button className="btn" onClick={reset}>Играть снова</button>}
    </div>
  );
}

function calculateWinner(board: string[]): string | null {
  const lines = [
    [0, 1, 2], [3, 4, 5], [6, 7, 8],
    [0, 3, 6], [1, 4, 7], [2, 5, 8],
    [0, 4, 8], [2, 4, 6],
  ];
  for (const [a, b, c] of lines) {
    if (board[a] && board[a] === board[b] && board[a] === board[c]) return board[a];
  }
  return board.every((c) => c) ? 'draw' : null;
}