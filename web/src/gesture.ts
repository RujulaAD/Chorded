export interface Landmark {
  x: number;
  y: number;
}

/** Port of get_fingers_up from hand_to_chord.py. Landmarks must already be in mirrored (display) space. */
export function getFingersUp(landmarks: Landmark[]): string[] {
  const wrist = landmarks[0];
  const fingersUp: string[] = [];

  const thumbTip = landmarks[4];
  const thumbIp = landmarks[3];
  const thumbMcp = landmarks[2];
  const pinkyMcp = landmarks[17];
  if (thumbMcp.x < pinkyMcp.x) {
    if (thumbTip.x < thumbIp.x) fingersUp.push('thumb');
  } else if (thumbTip.x > thumbIp.x) {
    fingersUp.push('thumb');
  }

  const fingerJoints: [number, number, string][] = [
    [8, 6, 'index'],
    [12, 10, 'middle'],
    [16, 14, 'ring'],
    [20, 18, 'pinky'],
  ];
  for (const [tipIndex, pipIndex, name] of fingerJoints) {
    const tip = landmarks[tipIndex];
    const pip = landmarks[pipIndex];
    const tipDistance = Math.hypot(tip.x - wrist.x, tip.y - wrist.y);
    const pipDistance = Math.hypot(pip.x - wrist.x, pip.y - wrist.y);
    if (tipDistance > pipDistance) fingersUp.push(name);
  }

  return fingersUp;
}
