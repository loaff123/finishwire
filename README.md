# FinishWire

[Open the checkout planner · 在线使用](https://loaff123.github.io/finishwire/)

62 left, three darts. Aim on the wire between 9 and 12 or at the centre of treble 7? On one simulated set of throws, the wire gives the best worst-case finish rate. On the next set, the centre wins. FinishWire lets you follow the miss, see the new target and test the entire strategy on throws held back from fitting.

## Try a visit

In the English or Simplified Chinese interface, pick **Tall**, leave drift at 4 mm and switch between **Robust**, **Nominal** and **Centres**. The dots show on-board landings without drift. The outcome list instead uses one worst first shift. Choose S9 there to see what to do with 53 left and two darts. Undo to return. Try 159 to see why no aim is recommended.

For your own practice, note each throw's displacement from its intended point, including misses. Paste one `right,up` pair per line in **Edit offsets**, in whole millimetres. Use a separate session in the optional test box. Each set takes 1–512 rows with coordinates from −500 to 500. Repetitions add weight. The app runs in your browser. Downloads include the offsets and all three policies for the displayed state.

## Run offline

Node.js 22.12 or later. No runtime packages, build system or accounts.

```sh
node cli.mjs --double-one > two.json
node cli.mjs --verify two.json
node cli.mjs evidence/input.json > check.json
cmp check.json evidence/report.json
sh tests/run.sh
```

The double-one practice case gives 2,126,976 successful sequences out of 16,777,216 under worst drift. For a short input, try the following as a JSON file with `node cli.mjs FILE.json`. Robust aims at S18 with 30/36 under drift. Add a `validation` array of pairs to replay on fresh throws. An unmodified report passes `--verify` by recalculation, which does not authenticate its author.

```json
{"score":40,"darts":2,"drift":3,"offsets":[[0,0],[0,0],[3,4],[-2,1],[0,-9],[1,12]]}
```

To host locally, run `sh build.sh`, then `python3 -m http.server 8000 --bind 127.0.0.1 --directory dist` and visit <http://127.0.0.1:8000/finishwire/>. Use HTTP for modules and the worker. To repeat the full suite on Linux with Chromium installed, run the following from the source root. Set CHROMIUM if the executable is outside /usr/bin/chromium.

```sh
npm ci --ignore-scripts --no-audit --no-fund
BENCH=1 BROWSER=1 CAPTURE="$PWD/dist/screens" sh tests/run.sh
```

## Scope

The objective is a double-out **this visit**. Each dart draws independently from your observed pattern after a shift chosen for that aim. The shift is zero or exactly the specified distance along one axis. Worst case covers only these choices. The aim grid is finite and the wires idealised. No bounce-outs, score-dependent scatter, opponent play or future turns. The example throws are simulated. Test on other throws before trusting a pattern. See the [technical report](REPORT.md), [release gates](ACCEPTANCE.md) and [MIT licence](LICENSE).

## 简体中文

剩 62 分、手里还有三镖，瞄 9 和 12 的分界线，还是三倍 7 的中心？默认模拟样本中，分界线在最差偏移下表现最好。换用另一组模拟落点后，中心策略领先。FinishWire 可以追踪每个失手分支，比较三种策略，并用另一组落点检查结论。

选择纵向散布、4 毫米偏移，切换抗偏移、无偏移优化和仅中心。图上只画无偏移时落在靶内的点。下方分支采用一种最不利的首镖偏移。点 S9 可继续查看剩 53 分、两镖时的瞄点。试试 159 分，查看本轮无法收尾时的提示。

使用自己的练习记录时，在“编辑误差”中逐行粘贴相对瞄点的整数毫米偏差，右、上为正，用英文逗号分隔。每组 1 至 512 行，每个坐标在 −500 至 500 之间。保留脱靶记录和重复项，另取一组未参与拟合的记录用于复核。浏览器在本机计算，导出文件含原始输入。

使用 Node.js 22.12 以上版本，按上方命令复现。运行 `node cli.mjs --double-one` 可查看只剩 2 分的案例。短例输入的抗偏移策略瞄单倍 18，最差情形为 30/36。运行 `sh tests/run.sh` 可离线检查。完整浏览器测试另需锁定的开发依赖和 Chromium。

本工具只计算本轮双倍区收尾。每镖独立、有放回地抽样，在抽取之前允许针对瞄点选择不偏移或沿上下左右之一移动指定距离。结论仅对这些偏移、离散瞄点和给定样本成立。未模拟弹镖、瞄点改变导致的误差变化、对手及后续轮次。预设是模拟数据，不能直接推断真实选手的命中率。方法、反例和数据来源见[技术报告](REPORT.md)。
