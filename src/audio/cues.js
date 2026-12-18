/**
 * Which sound goes with which thing that happens in the kitchen. The game
 * says what happened; this decides what it sounds like.
 */

export function wireSound({ game, sound }) {
  game.on((e) => {
    switch (e.type) {
      case 'egg': sound.play('crack'); sound.play('plop'); break;
      case 'spoon': sound.play('salt'); break;
      case 'tare': case 'dial': sound.play('knob'); break;
      case 'door-open': sound.play('door', true); break;
      case 'door-shut': sound.play('door', false); break;
      case 'preheated': sound.play('ding'); break;
      case 'mixing': sound.play('ui'); break;
      case 'pan-in': case 'pan-out': case 'set-down': sound.play('clank'); break;
      case 'unmold': sound.play('plop'); break;
      case 'stack': sound.play('plop'); break;
      case 'spray': sound.play('spray'); break;
      case 'scoop': sound.play('plop'); break;
      case 'pick': sound.play('clink'); break;
      case 'load': case 'dollop': case 'pipe': sound.play('squish'); break;
      case 'spread': if (Math.random() < 0.3) sound.play('scrape'); break;
      case 'sprinkle': sound.play('shake'); break;
      case 'tool': sound.play('ui'); break;
      case 'plated': sound.play('bell'); break;
      default: break;
    }
  });

  return {
    update(dt) {
      const o = game.oven.state;
      const pouring = game.pouring;
      sound.update(dt, {
        burner: o.element ? 0.35 : o.set ? 0.12 : 0,
        stir: game.mixing === 'spatula' ? 0.3 : 0,
        mixer: game.mixing === 'mixer' ? 1 : 0,
        pour: pouring ? (pouring.kind === 'butter' ? 0.2 : pouring.kind === 'milk' || pouring.kind === 'batter' ? 0.5 : 1) : 0,
      });
    },
  };
}
