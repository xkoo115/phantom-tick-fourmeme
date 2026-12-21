export async function quotes(net, token) {
  if (!net?.addr || !token) return [];
  const w = await net.feed("window", token);
  return [
    { price: Number(w.mark) / 1e6, time: Number(w.updated) * 1000, window: w },
  ];
}
