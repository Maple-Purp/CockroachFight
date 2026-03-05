# Walkthrough - Cockroach Boss Fight

I have implemented the **Cockroach Boss** and integrated it into the game loop. Here is what has been added:

## Changes

### Boss Logic
- **AI**: The boss now has a state machine:
    - `WALKING`: Patrols back and forth.
    - `JUMPING`: leaps into the air.
    - `CHARGING`: fast dash attack dealing damage.
- **Gravity**: The boss now respects gravity, ensuring jumps look realistic.

### Combat System
- **Player Damage**: If you touch the boss, you take **10 damage**, get knocked back, and become invincible for 1 second (blinking effect).
- **Boss Damage**: If you jump on the boss's head (falling down onto it), you deal **10 damage** and bounce off.
- **Death**:
    - If Player HP hits 0 -> Game Over screen.
    - If Boss HP hits 0 -> Boss disappears, Upgrade Menu opens (placeholder).

### Visual Effects
- **Particles**: Hitting the boss spawns white particles.
- **Explosion**: Defeating the boss triggers a massive particle explosion.
- **Screen Shake**: 
    - Taking damage shakes the screen slightly.
    - Killing the boss shakes the screen violently.

## Verification Steps

1.  **Start the Game**: Click "Start Game" and choose a character.
2.  **Wait for Spawn**: The Boss ("CRUNCHY ROACH") should appear on the right side after 1 second.
3.  **Test Boss Attacks**:
    - Watch it walk.
    - Wait for it to randomly **Jump** or **Charge** (turn red).
4.  **Test Taking Damage**:
    - Walk into the boss. verifying your health bar decreases, you blink, and the **screen shakes**.
5.  **Test Defeating Boss**:
    - Jump on the boss's head approx 10 times.
    - Verify white particles spawn on each hit.
    - Ensure the boss boss explodes into particles upon death.
    - Verify the screen shakes on death.

### Audio Effects
- **Jump/Flip**: Retro beep/whoosh sounds.
- **Combat**: Crunch/impact sounds when hitting/getting hit.
- **Boss Charge**: Rising tone alarm.
- **Explosion**: Decay noise on boss death.

## Verification Steps

1.  **Start the Game**: Click "Start Game". **Verify** (if possible) that audio context resumes (you might hear a click or silence until action).
2.  **Test Movement**:
    - Jump -> Hear a high pitched beep.
    - Flip Gravity -> Hear a whoosh.
3.  **Test Boss Attacks**:
    - Wait for Charge -> Hear a rising alarm tone.
4.  **Test Combat**:
    - Hit Boss -> Hear a "crunch".
    - Get Hit -> Hear a distinct impact sound.
5.  **Test Victory**:
    - Kill Boss -> Hear a low explosion sound.

### Abilities
- **Gravity Flip**: Press `Space`.
- **Shoot Bean**: Press `Enter` or `Z`. Fires a green bean projectile.

### Enemies
- **Dust Bunnies**: Small brown monsters patrolling platforms.
    - Jump on them to squash.
    - Shoot them to defeat.
    - Don't touch them!

### Level Design
- **Verticality**: The level is much taller. The camera follows you up.
- **Scrolling**: The game is now a side-scroller.
- **Platforming**: Navigate across gaps on the Kitchen Counter.
- **Boss Arena**: The boss waits at the far right end of the level.

## Verification Steps

1.  **Start the Game**: Click "Start Game".
2.  **Test Shooting**:
    - Press `Enter` or `Z`.
    - Verify a green bean shoots out.
    - Verify "Pew" sound plays.
3.  **Test Minions**:
    - Find a brown square monster.
    - Jump on it -> It explodes.
    - Find another -> Shoot it -> It explodes.
4.  **Test Camera**:
    - Jump high. Verify the camera follows you UP.
    - Run right. Verify camera follows RIGHT.
    - Verify you never see "grey void" outside the level walls.
5.  **Platforming**: Jump over the gaps.
6.  **Reach the Boss**: Keep moving right until you reach the end (approx 3-4 screens).
7.  **Fight**:
    - The Boss should spawn when you enter the arena.
    - Shoot the boss from a distance.
    - Verify boss takes damage (HP bar drops, white flash).
    - Defeat him!

## Visuals
- Boss turns **RED** when charging.
- Player blinks when hit.
- Boss HUD name and health bar should be visible at the top right.
- Explosions and Screen Shake on significant events.
