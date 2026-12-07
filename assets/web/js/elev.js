const Elev = {
  URL: "https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png",
  Z: 14,
  tiles: new Map(),
  tile(x, y) {
    const k = `${x}/${y}`;
    return (
      this.tiles.has(k) ||
        (this.tiles.size > 60 && this.tiles.delete(this.tiles.keys().next().value),
        this.tiles.set(
          k,
          (async () => {
            const r = await fetch(this.URL.replace("{z}", this.Z).replace("{x}", x).replace("{y}", y), {
              mode: "cors",
            });
            if (!r.ok) throw new Error("dem " + r.status);
            const bmp = await createImageBitmap(await r.blob()),
              c = document.createElement("canvas");
            c.width = c.height = 256;
            const g = c.getContext("2d", { willReadFrequently: !0 });
            return (g.drawImage(bmp, 0, 0), g.getImageData(0, 0, 256, 256).data);
          })().catch((e) => {
            throw (this.tiles.delete(k), e);
          }),
        )),
      this.tiles.get(k)
    );
  },
  px(lat, lng) {
    const n = 256 * 2 ** this.Z,
      s = Math.sin((lat * Math.PI) / 180);
    return [((lng + 180) / 360) * n, (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * n];
  },
  async at(lat, lng) {
    const [X, Y] = this.px(lat, lng),
      x0 = Math.floor(X - 0.5),
      y0 = Math.floor(Y - 0.5),
      fx = X - 0.5 - x0,
      fy = Y - 0.5 - y0,
      h = async (gx, gy) => {
        const d2 = await this.tile(Math.floor(gx / 256), Math.floor(gy / 256)),
          i = (((gy % 256) + 256) % 256) * 256 + (((gx % 256) + 256) % 256);
        return d2[i * 4] * 256 + d2[i * 4 + 1] + d2[i * 4 + 2] / 256 - 32768;
      },
      [a, b, c, d] = await Promise.all([h(x0, y0), h(x0 + 1, y0), h(x0, y0 + 1), h(x0 + 1, y0 + 1)]);
    return a * (1 - fx) * (1 - fy) + b * fx * (1 - fy) + c * (1 - fx) * fy + d * fx * fy;
  },
  async apply(act) {
    const P = act.points;
    if (!P || P.length < 2 || act.altSrc === "dem" || act.mode === "pool") return !1;
    const idx = [0];
    let acc = 0;
    for (let i = 1; i < P.length; i++)
      ((acc += P[i][4] ? 0 : Geo.dist(P[i - 1], P[i])),
        (acc >= 15 || i === P.length - 1) && (idx.push(i), (acc = 0)));
    const val = [];
    for (let k = 0; k < idx.length; k += 40) {
      const part = await Promise.all(idx.slice(k, k + 40).map((i) => this.at(P[i][0], P[i][1])));
      val.push(...part);
    }
    if (val.some((v) => !isFinite(v) || v < -500 || v > 9e3)) return !1;
    act.gpsAlt == null && (act.gpsAlt = Geo.elevationGain(P));
    for (let k = 0; k < idx.length - 1; k++) {
      const i0 = idx[k],
        i1 = idx[k + 1],
        a = val[k],
        b = val[k + 1];
      for (let i = i0; i <= i1; i++) {
        const f = i1 === i0 ? 0 : (i - i0) / (i1 - i0);
        P[i][3] = Math.round((a + (b - a) * f) * 10) / 10;
      }
    }
    return ((act.altSrc = "dem"), !0);
  },
};
