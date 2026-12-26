// The avenue bends as a function of depth. x is the player's cross-street offset.
// Keeping the derivatives here lets the winch use the world-space velocity.
export const lane = s => 15*(1-Math.cos(.018*s))+6*Math.sin(.033*s);
export const slope = s => .27*Math.sin(.018*s)+.198*Math.cos(.033*s);
export const bend = s => .00486*Math.cos(.018*s)-.006534*Math.sin(.033*s);
export const worldX = a => lane(a.s)+a.x;
