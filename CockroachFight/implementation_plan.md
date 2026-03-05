# Implementation Plan - Feedback & Expansion

Addressing user feedback reqarding camera, bounds, and content.

## Proposed Changes

### Camera & Level
#### [MODIFY] [Game.js](file:///C:/Users/eve/.gemini/antigravity/scratch/battle-of-the-beans/js/Game.js)
- Update Camera logic in `update()`:
    - Implement vertical following: `this.camera.y = this.player.y - this.height / 2`.
    - Add clamping to keep camera within world bounds (0 to LevelHeight).
    - Ensure horizontal clamping matches new level width.

#### [MODIFY] [LevelManager.js](file:///C:/Users/eve/.gemini/antigravity/scratch/battle-of-the-beans/js/LevelManager.js)
- **Map Expansion**:
    - Increase the height of the level array (e.g., 20-30 rows instead of 11) to allow high jumps and vertical exploration.
    - Design a map with higher platforms.
    - Add code to interpret 'M' in the map string as a "Monster" spawn point.
    - `getMapHeight()` helper.

### Content: Small Monsters

#### [NEW] [Enemy.js](file:///C:/Users/eve/.gemini/antigravity/scratch/battle-of-the-beans/js/Enemy.js)
- `Enemy` class (inherits from a base or standalone):
    - `update()`: Simple patrol AI (walk until wall/edge, then turn).
    - `takeDamage()`: Die in 1 hit (spawn particles).
    - `draw()`: Simple sprite/color.

#### [MODIFY] [Game.js](file:///C:/Users/eve/.gemini/antigravity/scratch/battle-of-the-beans/js/Game.js)
- Add `this.enemies = []`.
- Update/Draw enemies.
- Check collision:
    - Player vs Enemy (Player takes damage).
    - Projectile vs Enemy (Enemy dies).

## Verification Plan

### Manual Verification
1.  **Vertical Camera**: Jump high. Confirm camera moves up to keep bean centered.
2.  **Bounds**: Ensure camera stops at floor and ceiling of the level (no "grey area" outside map).
3.  **Enemies**: Find "Small Monsters" on platforms. Shoot them (they should die). Touch them (Player takes damage).
