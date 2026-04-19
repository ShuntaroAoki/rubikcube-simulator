# ルービックキューブシミュレータ 設計書

最終更新: 2026-04-19（インタラクション変更 / シャッフル・マーク全消去追加）

## 1. 概要

Web ブラウザ上で動作する 3x3x3 ルービックキューブシミュレータ。単一の `index.html` をブラウザで開くことで実行可能。Three.js を用いた 3D レンダリングと、TypeScript による型安全なドメインロジックで構成する。

## 2. 要件

### 機能要件

| # | 要件 |
|---|---|
| F1 | HTML ファイルを表示することで実行できる |
| F2 | 3x3x3 のルービックキューブが表示される |
| F3 | マウス右クリックドラッグ **または背景（キューブ外）の左ドラッグ** で 3D カメラ回転ができる |
| F4 | キューブ面上で左ボタンを押下（ホールド）している間、回転可能な方向に矢印が表示される。ボタンを離すと矢印は消える |
| F5 | 矢印の方向にドラッグするとスライス回転がプレビューされ、ボタンを離すと 90° 単位で確定する |
| F6 | キューブ表面のダブルクリックでマーク（アルファベット）を付与できる |
| F7 | 既存マークのダブルクリックでそのマークが削除される |
| F8 | 次に付与するアルファベットは「既存マーク中の最大文字 + 1」（将来変更あり得る） |
| F9 | T キーで透過モードをトグルし、背面キューブが見えるようになる |
| F10 | S キーでタイムスタンプ付きのスクリーンショットが保存される |
| F11 | C キーで全マークを一括消去する |
| F12 | R キーでキューブをランダムにシャッフルする |

### 非機能要件

- **可読性**: ドメインロジックと描画の分離により、コアルールを Three.js ノイズなしで読めること
- **メンテ性**: マーク決定アルゴリズムなど変更が予想される箇所を差し替え可能にすること
- **拡張性**: ソルバー等の機能追加が局所的な変更で済む構造にすること
- **テスト容易性**: ドメイン層を単体テスト可能に保つこと

## 3. 技術スタック

| 項目 | 採用 | 理由 |
|---|---|---|
| 言語 | TypeScript | 型安全性と IDE 支援 |
| 3D エンジン | Three.js (ESM) | デファクト。CDN / npm どちらからでも利用可 |
| カメラ操作 | `three/addons/controls/OrbitControls` | 右ドラッグのみカメラ回転に限定して流用 |
| ビルド | Vite | 開発サーバ・TS トランスパイル・静的ビルドを一体で提供 |
| テスト | Vitest（domain 層のみ） | Vite と統合でき、DOM 不要でコア検証 |
| Lint | ESLint + import 境界ルール | レイヤー依存方向を機械的に保証 |

実行形態: `npm run dev` で開発、`npm run build` で `dist/` に静的ファイル生成 → `dist/index.html` を任意の静的サーバで配信（ES モジュールの都合で `file://` 直接オープンは不可。README に明記）。

## 4. アーキテクチャ

### 4.1 レイヤー構成

Clean Architecture を軽量化した 4 レイヤー構成を採用する。

```
main.ts → app → { domain, rendering, input }
rendering → domain          （描画はドメインを参照）
input     → domain          （入力解釈もドメイン型を参照）
domain    → (何にも依存しない)
```

**厳守ルール**: `domain/` 配下から `three` を import することを禁止する（ESLint で強制）。

### 4.2 ディレクトリ構造

```
rubikcube-sim/
├─ index.html
├─ package.json
├─ tsconfig.json
├─ vite.config.ts
├─ .eslintrc.cjs
├─ docs/
│  └─ DESIGN.md                  # 本ドキュメント
└─ src/
   ├─ main.ts                    # Vite エントリ = 合成ルート
   ├─ types.ts                   # 共有型（CubieId, FaceId 等）
   │
   ├─ domain/                    # ★純粋 TS、Three.js 非依存
   │  ├─ cube/
   │  │  ├─ Face.ts              # Face enum, 軸ユーティリティ
   │  │  ├─ Cubie.ts             # 論理位置と色・マークの保持
   │  │  └─ Cube.ts              # 27 cubie の状態・slice 抽出・回転適用
   │  ├─ rotation/
   │  │  └─ RotationPlan.ts      # 面クリックから axis/slice/候補方向を決定
   │  └─ marks/
   │     ├─ MarkStore.ts         # 付与済みマークの集合と CRUD
   │     └─ MarkStrategy.ts      # 次文字決定ストラテジ（差し替え可）
   │
   ├─ rendering/                 # Three.js 描画層
   │  ├─ SceneContext.ts         # scene/camera/renderer/controls
   │  ├─ CubeView.ts             # Cube → 27 mesh
   │  ├─ ArrowView.ts            # RotationPlan → 矢印メッシュ
   │  ├─ MarkView.ts             # MarkStore → CanvasTexture プレーン
   │  ├─ RotationAnimator.ts     # スライス回転の補間アニメ
   │  └─ materials/
   │     └─ ColorScheme.ts
   │
   ├─ input/                     # 生イベント → アクション
   │  ├─ Picker.ts               # Raycaster で cubie/face/ローカル座標特定
   │  ├─ ClickArbiter.ts         # single / double クリック分離
   │  ├─ DragRouter.ts           # 矢印ドラッグ vs カメラドラッグ振り分け
   │  └─ KeyBindings.ts          # T / S キー
   │
   └─ app/                       # 層を束ねるオーケストレーション
      ├─ App.ts                  # 各層を配線、入力ステートマシン
      ├─ commands/
      │  ├─ ToggleMarkCommand.ts
      │  ├─ ClearMarksCommand.ts # C キー
      │  └─ ShuffleCommand.ts    # R キー
      └─ features/
         ├─ Transparency.ts      # T キー機能
         └─ Screenshot.ts        # S キー機能
```

### 4.3 他構成との比較（採用理由）

| 構成 | メリット | デメリット | 判断 |
|---|---|---|---|
| 機能別 | 関連コードが近い／機能追加削除が局所的 | レイヤー混在で Three.js 依存が漏れやすい／小機能フォルダが乱立 | 本件規模では冗長 |
| **レイヤー別（採用）** | **依存方向が明示／純粋ロジック分離／単体テスト容易** | 機能追加時に複数フォルダを触る | **ドメインロジックが非自明な中小規模に最適** |
| レイヤー→機能ハイブリッド | 両者の良いとこ取り | 階層が深くボイラ増 | 過剰 |
| Clean / Hexagonal 厳格版 | フレームワーク非依存な core を徹底 | 抽象化コスト大 | 過剰 |
| フラット | 一覧性が高い | 10 ファイル超で破綻 | 規模的に不足 |

## 5. ドメインモデル

### 5.1 Face

6 面を列挙し、面ごとの法線ベクトル・軸情報を引けるようにする。

```ts
export enum FaceId { PX, NX, PY, NY, PZ, NZ }
export const FaceNormal: Record<FaceId, Vec3Lit>;
export function perpendicularAxes(face: FaceId): [Axis, Axis];
```

### 5.2 Cubie

1 個の小キューブ。論理位置 `(x, y, z) ∈ {-1, 0, 1}³` と、見えている面の色・マークを保持する。Three.js への参照は持たない。

### 5.3 Cube

`Cubie[27]` と、以下の操作を提供する：

- `slice(axis, index)`: 指定軸・指定スライスの 9 cubie 取得
- `applyRotation(axis, index, quarterTurns)`: 論理状態の 90° 更新
- `findCubieAt(pos)`: 位置から cubie を引く

アニメーション中の中間状態は持たない（描画層が持つ）。

### 5.4 RotationPlan

「面クリック情報 → 有効な回転候補」を計算する純粋関数群。

```ts
export interface RotationCandidate {
  axis: Axis;          // 回転軸
  sliceIndex: -1 | 0 | 1;
  dragDir: Vec2Lit;    // スクリーン空間での矢印方向（事前計算済）
  label: RotationLabel;
}
export function planFromFaceClick(
  cube: Cube,
  cubie: Cubie,
  face: FaceId,
  camera: CameraProjection
): RotationCandidate[];
```

**矢印の数**: 面法線を `n`、他の 2 軸を `u, v` とすると、クリック面を実際に動かす回転は以下 4 つ：
- `u` 軸スライス回転 × 2 方向
- `v` 軸スライス回転 × 2 方向

面法線 `n` 周りの回転は面が自転するだけ（クリック面を動かさない）ため矢印化しない。したがって**常に 4 本**。

### 5.5 MarkStrategy（差し替え可能）

マーク文字の決定は仕様変更が予想されるため、Strategy パターンで分離する。

```ts
export interface MarkStrategy {
  /** 既存マーク一覧から次に付与する文字列を返す。null なら付与しない */
  next(existing: ReadonlyArray<string>): string | null;
}

export class MaxPlusOneStrategy implements MarkStrategy {
  next(existing: ReadonlyArray<string>): string | null {
    if (existing.length === 0) return 'A';
    const max = Math.max(...existing.map(c => c.charCodeAt(0)));
    const next = max + 1;
    return next > 'Z'.charCodeAt(0) ? null : String.fromCharCode(next);
  }
}
```

将来の拡張例:
- `SmallestUnusedStrategy`: 削除後の穴を埋める
- `SequentialNumberStrategy`: 数字連番
- `UserPromptStrategy`: ユーザに入力させる

切り替えは `App.ts` 合成時の注入のみで完結する。

### 5.6 MarkStore

`Map<CubieId × FaceId, string>` を保持し、付与・削除・全取得を提供。`MarkStrategy` からは独立で、ストラテジは `MarkStore.allMarks()` を入力として受け取る。

## 6. インタラクション設計

### 6.1 入力の振り分け

| イベント | 振り分け先 | 備考 |
|---|---|---|
| 右ドラッグ | OrbitControls | `mouseButtons.RIGHT = ROTATE` を常時設定 |
| 左 pointerdown (面にヒット) | ArrowView 表示 | 回転可能 4 方向の矢印をその場で表示。OrbitControls の `LEFT` は `null` に設定しカメラに奪われないようにする |
| 左 pointerdown (背景) | OrbitControls | その pointerdown 直前に `mouseButtons.LEFT = ROTATE` を動的にセット（詳細 6.3） |
| 左 pointermove (矢印表示中 / 閾値超過) | RotationAnimator | 初回移動時にドラッグベクトルと各候補の screen dir の内積最大を選択し `animator.begin`。以降の move で角度更新 |
| 左 pointerup (ドラッグ中) | `animator.commit()` | 最寄り 90° にスナップ |
| 左 pointerup (ドラッグなし) | ArrowView をクリア & ClickArbiter 送信 | 仕様 F4 により矢印は常時クリア。2 度目が 250ms 以内かつ近距離なら double として ToggleMark |
| ダブルクリック | ToggleMarkCommand | 2 連続 pointerup の 250ms 判定 |
| T キー | Transparency トグル | |
| C キー | ClearMarksCommand | |
| R キー | ShuffleCommand | 実行中は `App.busy = true` で左入力を全遮断 |
| S キー | Screenshot 保存 | ファイル名 `rubik_YYYYMMDD_HHmmss.png` |

### 6.2 シングル vs ダブルクリックの分離

矢印の表示/非表示は pointerdown/pointerup の直接制御なので、`ClickArbiter` は double 判定のみを担う（`onSingle` は no-op）。ルール:
- 直前の pointerup から 250ms 以内 かつ 位置差 8px 以内 → double として発火
- それ以外 → 記録のみ（矢印は既に pointerup で消えている）

ドラッグ（4px 以上移動）が検出された場合は double 判定対象外。

### 6.3 背景ドラッグでカメラ回転

OrbitControls 本体は `pointerdown` を bubble 段階で購読する。App は **capture 段階** で同じ `pointerdown` を購読し、以下のいずれかに決定してから OrbitControls 本体を走らせる：

1. Raycast が cubie にヒット → `mouseButtons.LEFT = null`（OrbitControls は左を無視、App が矢印 UI を担当）
2. Raycast が外れ → `mouseButtons.LEFT = THREE.MOUSE.ROTATE`（OrbitControls が左ドラッグでカメラ回転）
3. `busy` 中（シャッフル実行中など）→ `mouseButtons.LEFT = null`（全遮断）

capture 段階で書き換えるため、OrbitControls 本体が読み取る時点では決定済みの値になる。

### 6.4 矢印の 2D 方向事前計算

矢印表示時に、カメラ投影行列で各候補の 3D ベクトルをスクリーン空間に写像し、`screenDirs` をキャッシュ。ドラッグ判定はこのキャッシュとの内積比較のみで行う。カメラが動いた場合の更新は行わず、再度 pointerdown された時点で再計算する（ホールド中にカメラ回転はしない運用）。

## 7. 回転アニメーション

1. `RotateSliceCommand` 発火時、対象 9 cubie を一時 `THREE.Group` に `attach`
2. リリース時のドラッグ量から 90°/180°/-90° のいずれかにスナップ
3. `requestAnimationFrame` でグループの `rotation[axis]` を補間（easeOutQuad, 200ms 程度）
4. アニメ完了後、グループを `detach` し各 cubie をルートに戻す
5. `Cube.applyRotation()` で論理状態を更新
6. `CubeView` に再同期（位置・姿勢のズレを吸収）

## 8. 描画層の詳細

### 8.1 CubeView

- 27 cubie を `BoxGeometry`（わずかに丸めるなら `RoundedBoxGeometry`）で生成
- 各 cubie は 6 マテリアルを持つ（内側を向く面は黒）
- cubie 間隔はわずかに空ける（視覚的な区切り）
- `Cube` の論理状態を監視し、差分同期

### 8.2 MarkView

- 面ごとに `PlaneGeometry` を法線方向へ `+0.01` オフセット配置
- テクスチャは `CanvasTexture`（白背景に黒字 1 文字）
- 該当面に対応する cubie の mesh の子として追加し、cubie と一緒に動く
- 透過モード ON でもマークは視認できるよう独立制御

### 8.3 ArrowView

- 4 本の 3D 矢印メッシュ（円錐 + 円柱 or `ExtrudeGeometry`）
- クリック面の中心から `u, v` 各方向に配置
- 常に最前面描画（`renderOrder` 最大、`depthTest=false` など）

### 8.4 RotationAnimator

- アクティブな回転は同時 1 つのみ（排他）
- カメラ操作と両立させるため、回転中も OrbitControls を無効化しない（ただし左ボタンは奪う）

## 9. 機能（app/features）

### 9.1 Transparency (T キー)

- `rendering/CubeView` に `setOpacity(opacity: number)` API
- 全 cubie マテリアルの `transparent` と `opacity` を一括更新
- T キートグルで `1.0` ⇄ `0.35`
- マークプレーンは常時不透明

### 9.2 ClearMarks (C キー)



- `MarkStore.clear()` で全エントリ削除 → `MarkView.refresh()` で対応するプレーンも破棄
- `busy` 中は無効

### 9.3 Shuffle (R キー)

- `RotationAnimator.perform(axis, slice, quarterTurns, durationMs)` を使い、20 回の 90° 回転を 70ms/回で直列に実行（約 1.4 秒）
- 直前と同じ軸を避けるため、同軸が 2 連続したら軸を 1 つずらす
- 実行中は `App.busy = true` とし、pointerdown capture でもカメラ含む左入力を遮断
- `perform()` は通常の `begin + commit` と異なり 0 → 目標角度を tween するスクリプト実行専用経路。将来のソルバーからも再利用できる

### 9.4 Screenshot (S キー)

- `renderer.render()` 直後に `renderer.domElement.toDataURL('image/png')`
- `<a download>` による自動ダウンロード
- ファイル名: `rubik_YYYYMMDD_HHmmss.png`（タイムゾーンはローカル）
- `preserveDrawingBuffer` は不要（同フレーム内で取得）

## 10. 型定義の方針

`src/types.ts` に以下を集約する。

```ts
export type Axis = 'x' | 'y' | 'z';
export type SliceIndex = -1 | 0 | 1;
export type CubieId = string;   // "x,y,z" 形式のハッシュ
export interface Vec3Lit { x: number; y: number; z: number }
export interface Vec2Lit { x: number; y: number }
```

Three.js の `Vector3` はドメイン層では使わず、リテラル型で表現する。

## 11. ビルド・実行

```bash
npm install
npm run dev         # 開発サーバ
npm run build       # dist/ へ静的ビルド
npm run preview     # dist をローカル配信
npm run test        # domain 層の単体テスト
npm run lint        # ESLint（レイヤー境界を含む）
```

## 12. 拡張の想定

| 将来機能 | 想定追加 |
|---|---|
| ソルバー | `domain/solver/` 追加、`app/commands/SolveCommand.ts` 追加のみ |
| 履歴 (Undo/Redo) | `app/commands/` が既に Command パターン。History スタックを `app/` に追加 |
| マーク文字仕様変更 | `domain/marks/MarkStrategy.ts` の実装を差し替え、`App.ts` で注入先を変更 |
| キューブサイズ変更 (2x2, 4x4) | `domain/cube/Cube.ts` を `size` パラメタライズ。rendering 側は追従 |
| シリアライズ / 共有 URL | `domain/cube/CubeSerializer.ts` を追加し、`main.ts` で URL パラメータ連携 |

## 13. 未決事項

現時点で本設計に未決事項はなし。実装中に判明した場合は本書を更新する。
