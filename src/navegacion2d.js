import { IalaGame2D } from './simulation/IalaGame2D.js';

document.addEventListener('DOMContentLoaded', () => {
  const game = new IalaGame2D({ standalone: true });
  game.setActive(true);
  window.ialaGame2D = game;
});
