// Video ki awaaz mein 0.6 sec se lambe chup hisse dhoondta hai
export async function findPauses(blob) {
  const ctx = new AudioContext();
  try {
    const buf = await ctx.decodeAudioData(await blob.arrayBuffer());
    const data = buf.getChannelData(0), step = Math.round(buf.sampleRate * 0.02);
    const level = [];
    for (let i = 0; i + step <= data.length; i += step) {
      let sum = 0;
      for (let j = i; j < i + step; j++) sum += data[j] * data[j];
      level.push(Math.sqrt(sum / step));
    }
    const loud = [...level].sort((a, b) => a - b)[Math.floor(level.length * 0.9)] || 0;
    const cuts = [];
    let from = 0;
    for (let i = 0; i <= level.length; i++) {
      if (i < level.length && level[i] < loud * 0.12) continue;
      const a = from * 0.02, b = i * 0.02;
      // bolne ke aas-paas 0.15 sec chhodte hain, taaki shabd na kate
      if (b - a > 0.6) cuts.push([a ? a + 0.15 : 0, i < level.length ? b - 0.15 : b + 1]);
      from = i + 1;
    }
    return cuts;
  } finally { ctx.close(); }
}
