/-
The formulas behind the "Gases" and "Fluids" tabs of Smoke Tunnel.
Mathlib has no fluid mechanics, so the equations are written out here from its calculus.
Every derivative is named and shown to exist, so that Lean's convention that a missing
derivative is `0` cannot make a statement true by accident.
-/
import Mathlib

open Real

namespace SmokeTunnel

/-! ### Shock tube: the gas spreading out behind the burst wall

Air has a ratio of heat capacities of `7/5`. `r`, `P` and `a` are the density, pressure and speed
of sound of the squeezed gas at rest. `c = (5 a - x / t) / 6` is the speed of sound in the fan. -/

/-- The fan solves the equations of a gas without friction: mass is kept, pressure pushes the gas,
and pressure follows the gas as it is squeezed or stretched. -/
theorem fan_solves (r P a : ℝ) (hr : 0 < r) (ha : 0 < a) (sound : a ^ 2 = 7 / 5 * P / r) :
    ∃ ρt ρx ut ux pt px : ℝ → ℝ → ℝ, ∀ x t : ℝ, 0 < t →
      let u := fun x t : ℝ ↦ 5 / 6 * (a + x / t)
      let ρ := fun x t : ℝ ↦ r * ((5 * a - x / t) / 6 / a) ^ 5
      let p := fun x t : ℝ ↦ P * ((5 * a - x / t) / 6 / a) ^ 7
      (HasDerivAt (fun s ↦ ρ x s) (ρt x t) t ∧ HasDerivAt (fun s ↦ ρ s t) (ρx x t) x ∧
        HasDerivAt (fun s ↦ u x s) (ut x t) t ∧ HasDerivAt (fun s ↦ u s t) (ux x t) x ∧
        HasDerivAt (fun s ↦ p x s) (pt x t) t ∧ HasDerivAt (fun s ↦ p s t) (px x t) x) ∧
      ρt x t + (u x t * ρx x t + ρ x t * ux x t) = 0 ∧
      ρ x t * (ut x t + u x t * ux x t) = -px x t ∧
      pt x t + u x t * px x t + 7 / 5 * p x t * ux x t = 0 := by
  refine ⟨fun x t ↦ r * (5 * ((5 * a - x / t) / 6 / a) ^ 4 * (x / t ^ 2 / 6 / a)),
    fun x t ↦ r * (5 * ((5 * a - x / t) / 6 / a) ^ 4 * (-(1 / t) / 6 / a)),
    fun x t ↦ 5 / 6 * (-x / t ^ 2), fun _ t ↦ 5 / 6 * (1 / t),
    fun x t ↦ P * (7 * ((5 * a - x / t) / 6 / a) ^ 6 * (x / t ^ 2 / 6 / a)),
    fun x t ↦ P * (7 * ((5 * a - x / t) / 6 / a) ^ 6 * (-(1 / t) / 6 / a)), ?_⟩
  intro x t ht u ρ p
  have ht' := ht.ne'
  have ha' := ha.ne'
  have dt : HasDerivAt (fun s ↦ x / s) (-x / t ^ 2) t :=
    ((hasDerivAt_const t x).div (hasDerivAt_id t) ht').congr_deriv (by simp)
  have dx : HasDerivAt (fun s ↦ s / t) (1 / t) x := (hasDerivAt_id x).div_const t
  have ct := ((dt.const_sub (5 * a)).div_const 6).div_const a
  have cx := ((dx.const_sub (5 * a)).div_const 6).div_const a
  have hP : P = 5 / 7 * r * a ^ 2 := by rw [sound]; field_simp
  refine ⟨⟨((ct.pow 5).const_mul r).congr_deriv (by push_cast; ring),
    ((cx.pow 5).const_mul r).congr_deriv (by push_cast; ring),
    (dt.const_add a).const_mul _, (dx.const_add a).const_mul _,
    ((ct.pow 7).const_mul P).congr_deriv (by push_cast; ring),
    ((cx.pow 7).const_mul P).congr_deriv (by push_cast; ring)⟩, ?_, ?_, ?_⟩
  · simp only [u, ρ]; field_simp; ring
  · simp only [u, ρ]; rw [hP]; field_simp; ring
  · simp only [u, p]; field_simp; ring

/-! ### Shocks. `M` is the Mach number before the shock, `g` the ratio of heat capacities. -/

/-- Mass, momentum and energy flow out of a square shock exactly as they flow in. -/
theorem shock_jumps (g M ρ p u : ℝ) (hg : 1 < g) (hM : 0 < M) (hρ : 0 < ρ)
    (mach : u ^ 2 = M ^ 2 * (g * p / ρ)) :
    let ρ' := ρ * ((g + 1) * M ^ 2 / ((g - 1) * M ^ 2 + 2))
    let p' := p * (1 + 2 * g / (g + 1) * (M ^ 2 - 1))
    let u' := u * ((g - 1) * M ^ 2 + 2) / ((g + 1) * M ^ 2)
    ρ' * u' = ρ * u ∧ p' + ρ' * u' ^ 2 = p + ρ * u ^ 2 ∧
      g / (g - 1) * p' / ρ' + u' ^ 2 / 2 = g / (g - 1) * p / ρ + u ^ 2 / 2 := by
  intro ρ' p' u'
  have h1 : g - 1 ≠ 0 := by linarith
  have h2 : g + 1 ≠ 0 := by linarith
  have h3 : (g - 1) * M ^ 2 + 2 ≠ 0 := by nlinarith [sq_nonneg M, mul_pos (sub_pos.2 hg) (pow_pos hM 2)]
  have h4 := hM.ne'
  have h5 := hρ.ne'
  have m : ρ * u ^ 2 = M ^ 2 * g * p := by rw [mach]; field_simp
  have hp : ρ' * u' ^ 2 = M ^ 2 * g * p * (((g - 1) * M ^ 2 + 2) / ((g + 1) * M ^ 2)) := by
    rw [← m]; simp only [ρ', u']; field_simp
  refine ⟨?_, ?_, ?_⟩
  · simp only [ρ', u']; rw [show (g - 1) * M ^ 2 = M ^ 2 * (g - 1) by ring] at *; field_simp
  · rw [hp, m]; simp only [p']; field_simp; ring
  · have hu : u' ^ 2 = M ^ 2 * (g * p / ρ) * (((g - 1) * M ^ 2 + 2) / ((g + 1) * M ^ 2)) ^ 2 := by
      rw [← mach]; simp only [u']; field_simp
    rw [hu, mach]; simp only [ρ', p']; field_simp; ring

/-- Behind a square shock the gas is always slower than sound: the square of the Mach number
there, `((g - 1) M² + 2) / (2 g M² - (g - 1))`, is between 0 and 1. -/
theorem shock_slows (g M : ℝ) (hg : 1 < g) (hM : 1 < M) :
    0 < ((g - 1) * M ^ 2 + 2) / (2 * g * M ^ 2 - (g - 1)) ∧
      ((g - 1) * M ^ 2 + 2) / (2 * g * M ^ 2 - (g - 1)) < 1 := by
  have h : 1 < M ^ 2 := by nlinarith
  have d : 0 < 2 * g * M ^ 2 - (g - 1) := by nlinarith
  refine ⟨div_pos (by nlinarith) d, (div_lt_one d).2 (by nlinarith)⟩

/-- A duct of air is narrowest exactly where the gas passes the speed of sound:
its area over the throat's, `((5 + M²) / 6)³ / M`, is at least 1, and is 1 only at Mach 1. -/
theorem throat_least (M : ℝ) (hM : 0 < M) :
    1 ≤ ((5 + M ^ 2) / 6) ^ 3 / M ∧ (((5 + M ^ 2) / 6) ^ 3 / M = 1 ↔ M = 1) := by
  have key : ((5 + M ^ 2) / 6) ^ 3 - M =
      (M - 1) ^ 2 * ((M ^ 4 + 2 * M ^ 3 + 18 * M ^ 2 + 34 * M + 125) / 216) := by ring
  have pos : 0 < (M ^ 4 + 2 * M ^ 3 + 18 * M ^ 2 + 34 * M + 125) / 216 := by positivity
  refine ⟨(one_le_div hM).2 (by nlinarith [mul_nonneg (sq_nonneg (M - 1)) pos.le]), ?_⟩
  rw [div_eq_one_iff_eq hM.ne', ← sub_eq_zero, key, mul_eq_zero, or_iff_left pos.ne',
    sq_eq_zero_iff, sub_eq_zero]

/-! ### Sound from a small source in wind at Mach `M`

`R = √(x² + (1 - M²)(y² + z²))`. A signal `F` sent from the origin arrives at `(x, y, z)` after
`(s R - M x) / (c (1 - M²))`. Slower than sound `s = 1`; faster than sound both `s = 1` and
`s = -1` arrive, inside the cone where `R` is real. -/

/-- The sound solves the wave equation carried along by the wind,
`(∂t + M c ∂x)² φ = c² (∂xx + ∂yy + ∂zz) φ`, for any signal that can be differentiated twice. -/
theorem sound_solves (F F' F'' : ℝ → ℝ) (hF : ∀ s, HasDerivAt F (F' s) s)
    (hF' : ∀ s, HasDerivAt F' (F'' s) s) (c M s : ℝ) (hc : 0 < c) (hM : M ^ 2 ≠ 1)
    (hs : s = 1 ∨ s = -1) :
    let R := fun x y z : ℝ ↦ √(x ^ 2 + (1 - M ^ 2) * (y ^ 2 + z ^ 2))
    let φ := fun t x y z : ℝ ↦ F (t - (s * R x y z - M * x) / (c * (1 - M ^ 2))) / R x y z
    ∃ φt φx φy φz φtt φtx φxx φyy φzz : ℝ → ℝ → ℝ → ℝ → ℝ, ∀ t x y z : ℝ,
      0 < x ^ 2 + (1 - M ^ 2) * (y ^ 2 + z ^ 2) →
      (HasDerivAt (fun q ↦ φ q x y z) (φt t x y z) t ∧ HasDerivAt (fun q ↦ φ t q y z) (φx t x y z) x ∧
        HasDerivAt (fun q ↦ φ t x q z) (φy t x y z) y ∧
        HasDerivAt (fun q ↦ φ t x y q) (φz t x y z) z) ∧
      (HasDerivAt (fun q ↦ φt q x y z) (φtt t x y z) t ∧
        HasDerivAt (fun q ↦ φt t q y z) (φtx t x y z) x ∧
        HasDerivAt (fun q ↦ φx t q y z) (φxx t x y z) x ∧
        HasDerivAt (fun q ↦ φy t x q z) (φyy t x y z) y ∧
        HasDerivAt (fun q ↦ φz t x y q) (φzz t x y z) z) ∧
      φtt t x y z + 2 * (M * c) * φtx t x y z + (M * c) ^ 2 * φxx t x y z =
        c ^ 2 * (φxx t x y z + φyy t x y z + φzz t x y z) := by
  intro R φ
  have hb : 1 - M ^ 2 ≠ 0 := fun h ↦ hM (by linarith)
  have hc' := hc.ne'
  have hs2 : s ^ 2 = 1 := by rcases hs with rfl | rfl <;> norm_num
  let τ := fun t x y z : ℝ ↦ t - (s * R x y z - M * x) / (c * (1 - M ^ 2))
  let b := 1 - M ^ 2
  let T := fun x y z : ℝ ↦ -(s * (x / R x y z) - M) / (c * b)
  refine ⟨fun t x y z ↦ F' (τ t x y z) / R x y z,
    fun t x y z ↦ F' (τ t x y z) * T x y z / R x y z - F (τ t x y z) * x / R x y z ^ 3,
    fun t x y z ↦ -F' (τ t x y z) * s * y / (c * R x y z ^ 2)
      - F (τ t x y z) * b * y / R x y z ^ 3,
    fun t x y z ↦ -F' (τ t x y z) * s * z / (c * R x y z ^ 2)
      - F (τ t x y z) * b * z / R x y z ^ 3,
    fun t x y z ↦ F'' (τ t x y z) / R x y z,
    fun t x y z ↦ F'' (τ t x y z) * T x y z / R x y z - F' (τ t x y z) * x / R x y z ^ 3,
    fun t x y z ↦ F'' (τ t x y z) * T x y z ^ 2 / R x y z
      - F' (τ t x y z) * s * (1 / R x y z - x ^ 2 / R x y z ^ 3) / (c * b) / R x y z
      - 2 * F' (τ t x y z) * T x y z * x / R x y z ^ 3
      - F (τ t x y z) * (1 / R x y z ^ 3 - 3 * x ^ 2 / R x y z ^ 5),
    fun t x y z ↦ F'' (τ t x y z) * y ^ 2 / (c ^ 2 * R x y z ^ 3)
      - F' (τ t x y z) * s / c * (1 / R x y z ^ 2 - 3 * b * y ^ 2 / R x y z ^ 4)
      - F (τ t x y z) * b * (1 / R x y z ^ 3 - 3 * b * y ^ 2 / R x y z ^ 5),
    fun t x y z ↦ F'' (τ t x y z) * z ^ 2 / (c ^ 2 * R x y z ^ 3)
      - F' (τ t x y z) * s / c * (1 / R x y z ^ 2 - 3 * b * z ^ 2 / R x y z ^ 4)
      - F (τ t x y z) * b * (1 / R x y z ^ 3 - 3 * b * z ^ 2 / R x y z ^ 5), ?_⟩
  intro t x y z hq
  have hR : 0 < R x y z := sqrt_pos.2 hq
  have hR' := hR.ne'
  have sq : R x y z ^ 2 = x ^ 2 + b * (y ^ 2 + z ^ 2) := sq_sqrt hq.le
  have hb' : b ≠ 0 := hb
  have Rx : HasDerivAt (fun q ↦ R q y z) (x / R x y z) x :=
    ((((hasDerivAt_id x).pow 2).add_const (b * (y ^ 2 + z ^ 2))).sqrt hq.ne').congr_deriv (by
      change _ / (2 * R x y z) = _; simp; field_simp)
  have Ry : HasDerivAt (fun q ↦ R x q z) (b * y / R x y z) y :=
    ((((((hasDerivAt_id y).pow 2).add_const (z ^ 2)).const_mul b).const_add (x ^ 2)).sqrt
      hq.ne').congr_deriv (by change _ / (2 * R x y z) = _; simp; field_simp)
  have Rz : HasDerivAt (fun q ↦ R x y q) (b * z / R x y z) z :=
    ((((((hasDerivAt_id z).pow 2).const_add (y ^ 2)).const_mul b).const_add (x ^ 2)).sqrt
      hq.ne').congr_deriv (by change _ / (2 * R x y z) = _; simp; field_simp)
  have τt : HasDerivAt (fun q ↦ τ q x y z) 1 t := (hasDerivAt_id t).sub_const _
  have τx : HasDerivAt (fun q ↦ τ t q y z) (T x y z) x :=
    ((((Rx.const_mul s).sub ((hasDerivAt_id x).const_mul M)).div_const (c * b)).const_sub
      t).congr_deriv (by simp only [T]; ring)
  have τy : HasDerivAt (fun q ↦ τ t x q z) (-(s * y) / (c * R x y z)) y :=
    ((((Ry.const_mul s).sub_const (M * x)).div_const (c * b)).const_sub t).congr_deriv
      (by field_simp)
  have τz : HasDerivAt (fun q ↦ τ t x y q) (-(s * z) / (c * R x y z)) z :=
    ((((Rz.const_mul s).sub_const (M * x)).div_const (c * b)).const_sub t).congr_deriv
      (by field_simp)
  have Tx : HasDerivAt (fun q ↦ T q y z)
      (-(s * (1 / R x y z - x ^ 2 / R x y z ^ 3)) / (c * b)) x :=
    ((((((hasDerivAt_id x).div Rx hR').const_mul s).sub_const M).neg).div_const
      (c * b)).congr_deriv (by simp; field_simp)
  refine ⟨⟨?_, ?_, ?_, ?_⟩, ⟨?_, ?_, ?_, ?_, ?_⟩, ?_⟩
  · exact (((hF _).comp t τt).div_const _).congr_deriv (by ring)
  · exact (((hF _).comp x τx).div Rx hR').congr_deriv (by simp [Function.comp]; field_simp)
  · exact (((hF _).comp y τy).div Ry hR').congr_deriv (by simp [Function.comp]; field_simp)
  · exact (((hF _).comp z τz).div Rz hR').congr_deriv (by simp [Function.comp]; field_simp)
  · exact (((hF' _).comp t τt).div_const _).congr_deriv (by ring)
  · exact (((hF' _).comp x τx).div Rx hR').congr_deriv (by simp [Function.comp]; field_simp)
  · refine (((((hF' _).comp x τx).mul Tx).div Rx hR').sub
      ((((hF _).comp x τx).mul (hasDerivAt_id x)).div (Rx.pow 3) (pow_ne_zero 3 hR'))).congr_deriv ?_
    simp [Function.comp]; field_simp; ring
  · refine (((((((hF' _).comp y τy).neg).mul_const s).mul (hasDerivAt_id y)).div
      ((Ry.pow 2).const_mul c) (mul_ne_zero hc' (pow_ne_zero 2 hR'))).sub
      (((((hF _).comp y τy).mul_const b).mul (hasDerivAt_id y)).div (Ry.pow 3)
        (pow_ne_zero 3 hR'))).congr_deriv ?_
    simp [Function.comp]; field_simp; linear_combination (R x y z ^ 2 * F'' (τ t x y z) * y ^ 2) * hs2
  · refine (((((((hF' _).comp z τz).neg).mul_const s).mul (hasDerivAt_id z)).div
      ((Rz.pow 2).const_mul c) (mul_ne_zero hc' (pow_ne_zero 2 hR'))).sub
      (((((hF _).comp z τz).mul_const b).mul (hasDerivAt_id z)).div (Rz.pow 3)
        (pow_ne_zero 3 hR'))).congr_deriv ?_
    simp [Function.comp]; field_simp; linear_combination (R x y z ^ 2 * F'' (τ t x y z) * z ^ 2) * hs2
  · have e2 : x ^ 2 = R x y z ^ 2 - b * (y ^ 2 + z ^ 2) := by linarith
    have hM2 : M ^ 2 = 1 - b := by simp only [b]; ring
    simp only [T]
    generalize F'' (τ t x y z) = A
    generalize F' (τ t x y z) = B
    generalize F (τ t x y z) = E
    generalize R x y z = r at *
    clear_value b
    field_simp
    linear_combination (A*r^2*x^2*(M - 1)*(M + 1)) * hs2
      + (A*M^2*r^4 - 2*A*M*r^3*s*x + A*b*r^4 + A*r^2*x^2 - 2*B*M*b*c*r^2*x - B*b*c*r^3*s + 3*B*b*c*r*s*x^2 - E*b^2*c^2*r^2 + 3*E*b^2*c^2*x^2) * hM2
      + (-b*(A*r^2 + 3*B*b*c*r*s + 3*E*b^2*c^2)) * e2

/-! ### Small waves on water of depth `d`, resting level `z = 0`, floor `z = -d` -/

/-- Speed `u, w` and pressure `p` of a small wave `η = a cos (k x - ω t)`: water is neither made
nor lost, it has no spin, pressure speeds it up, the floor is not crossed, the surface moves with
the water, and the pressure at the surface carries the wave's weight, provided `ω² = g k tanh (k d)`. -/
theorem wave_solves (a k ω g d : ℝ) (hk : 0 < k) (hd : 0 < d) (rule : ω ^ 2 = g * k * tanh (k * d)) :
    let η := fun t x : ℝ ↦ a * cos (k * x - ω * t)
    let u := fun t x z : ℝ ↦ a * ω * (cosh (k * (z + d)) / sinh (k * d)) * cos (k * x - ω * t)
    let w := fun t x z : ℝ ↦ a * ω * (sinh (k * (z + d)) / sinh (k * d)) * sin (k * x - ω * t)
    let p := fun t x z : ℝ ↦
      a * ω ^ 2 / k * (cosh (k * (z + d)) / sinh (k * d)) * cos (k * x - ω * t)
    ∃ ut ux uz wt wx wz px pz : ℝ → ℝ → ℝ → ℝ, ∀ t x z : ℝ,
      (HasDerivAt (fun s ↦ u s x z) (ut t x z) t ∧ HasDerivAt (fun s ↦ u t s z) (ux t x z) x ∧
        HasDerivAt (fun s ↦ u t x s) (uz t x z) z ∧ HasDerivAt (fun s ↦ w s x z) (wt t x z) t ∧
        HasDerivAt (fun s ↦ w t s z) (wx t x z) x ∧ HasDerivAt (fun s ↦ w t x s) (wz t x z) z ∧
        HasDerivAt (fun s ↦ p t s z) (px t x z) x ∧ HasDerivAt (fun s ↦ p t x s) (pz t x z) z) ∧
      ux t x z + wz t x z = 0 ∧ uz t x z = wx t x z ∧
      ut t x z = -px t x z ∧ wt t x z = -pz t x z ∧
      w t x (-d) = 0 ∧ HasDerivAt (fun s ↦ η s x) (w t x 0) t ∧ p t x 0 = g * η t x := by
  intro η u w p
  have hS : 0 < sinh (k * d) := sinh_pos_iff.2 (mul_pos hk hd)
  have hS' := hS.ne'
  have hk' := hk.ne'
  let C := fun z : ℝ ↦ cosh (k * (z + d)) / sinh (k * d)
  let D := fun z : ℝ ↦ sinh (k * (z + d)) / sinh (k * d)
  let q := fun t x : ℝ ↦ k * x - ω * t
  refine ⟨fun t x z ↦ a * ω * C z * (ω * sin (q t x)), fun t x z ↦ a * ω * C z * (-k * sin (q t x)),
    fun t x z ↦ a * ω * (k * D z) * cos (q t x), fun t x z ↦ a * ω * D z * (-ω * cos (q t x)),
    fun t x z ↦ a * ω * D z * (k * cos (q t x)), fun t x z ↦ a * ω * (k * C z) * sin (q t x),
    fun t x z ↦ a * ω ^ 2 / k * C z * (-k * sin (q t x)),
    fun t x z ↦ a * ω ^ 2 / k * (k * D z) * cos (q t x), ?_⟩
  intro t x z
  have qt : HasDerivAt (fun s ↦ q s x) (-ω) t :=
    (((hasDerivAt_id t).const_mul ω).const_sub (k * x)).congr_deriv (by simp)
  have qx : HasDerivAt (fun s ↦ q t s) k x :=
    (((hasDerivAt_id x).const_mul k).sub_const (ω * t)).congr_deriv (by simp)
  have h : HasDerivAt (fun s ↦ k * (s + d)) k z :=
    (((hasDerivAt_id z).add_const d).const_mul k).congr_deriv (by simp)
  have dC : HasDerivAt C (k * D z) z := (h.cosh.div_const _).congr_deriv (by simp only [D]; ring)
  have dD : HasDerivAt D (k * C z) z := (h.sinh.div_const _).congr_deriv (by simp only [C]; ring)
  refine ⟨⟨(qt.cos.const_mul _).congr_deriv (by simp only [C, q]; ring),
    (qx.cos.const_mul _).congr_deriv (by simp only [C, q]; ring),
    (dC.const_mul _).mul_const _, (qt.sin.const_mul _).congr_deriv (by simp only [D, q]; ring),
    (qx.sin.const_mul _).congr_deriv (by simp only [D, q]; ring), (dD.const_mul _).mul_const _,
    (qx.cos.const_mul _).congr_deriv (by simp only [C, q]; ring), (dC.const_mul _).mul_const _⟩,
    by ring, by ring, by field_simp, by field_simp, by simp [w], ?_, ?_⟩
  · refine (qt.cos.const_mul a).congr_deriv ?_
    simp only [w, zero_add, div_self hS']; ring
  · have hC := (cosh_pos (k * d)).ne'
    simp only [p, η, zero_add]; rw [rule, tanh_eq_sinh_div_cosh]; field_simp

/-! ### Warm fluid rising between smooth plates -/

/-- The least Rayleigh number at which a roll can grow. For a roll whose wavenumber squared is
`s`, it is `(s + π²)³ / s`; that is never below `27 π⁴ / 4` (about 657.5), and equals it only for
`s = π² / 2`. -/
theorem heat_least (s : ℝ) (hs : 0 < s) :
    27 * π ^ 4 / 4 ≤ (s + π ^ 2) ^ 3 / s ∧
      ((s + π ^ 2) ^ 3 / s = 27 * π ^ 4 / 4 ↔ s = π ^ 2 / 2) := by
  have key : (s + π ^ 2) ^ 3 - 27 * π ^ 4 / 4 * s = (s - π ^ 2 / 2) ^ 2 * (s + 4 * π ^ 2) := by ring
  have pos : 0 < s + 4 * π ^ 2 := by positivity
  refine ⟨(le_div_iff₀ hs).2 (by nlinarith [mul_nonneg (sq_nonneg (s - π ^ 2 / 2)) pos.le]), ?_⟩
  rw [div_eq_iff hs.ne', ← sub_eq_zero, key, mul_eq_zero, or_iff_left pos.ne', sq_eq_zero_iff,
    sub_eq_zero]

end SmokeTunnel
