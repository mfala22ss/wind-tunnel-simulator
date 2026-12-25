/-
The formulas behind the "Basic flows" and "Aeroplane" tabs of Smoke Tunnel.
Mathlib has no fluid mechanics, so the flow equations are written out here from its calculus.
Density is 1 and `ν` is the kinematic viscosity. Every field is a function of time, x and y.
-/
import Mathlib

open Real

namespace SmokeTunnel

/-- `u, v` (velocity) and `p` (pressure) solve the two-dimensional incompressible Navier-Stokes
equations at every point of `S`. The derivatives are named and shown to exist, so that Lean's
convention that a missing derivative is `0` cannot make this true by accident. -/
def SolvesNavierStokes (ν : ℝ) (S : Set (ℝ × ℝ × ℝ)) (u v p : ℝ → ℝ → ℝ → ℝ) : Prop :=
  ∃ ut ux uy uxx uyy vt vx vy vxx vyy px py : ℝ → ℝ → ℝ → ℝ, ∀ t x y : ℝ, (t, x, y) ∈ S →
    (HasDerivAt (fun s ↦ u s x y) (ut t x y) t ∧ HasDerivAt (fun s ↦ u t s y) (ux t x y) x ∧
      HasDerivAt (fun s ↦ u t x s) (uy t x y) y ∧ HasDerivAt (fun s ↦ ux t s y) (uxx t x y) x ∧
      HasDerivAt (fun s ↦ uy t x s) (uyy t x y) y) ∧
    (HasDerivAt (fun s ↦ v s x y) (vt t x y) t ∧ HasDerivAt (fun s ↦ v t s y) (vx t x y) x ∧
      HasDerivAt (fun s ↦ v t x s) (vy t x y) y ∧ HasDerivAt (fun s ↦ vx t s y) (vxx t x y) x ∧
      HasDerivAt (fun s ↦ vy t x s) (vyy t x y) y) ∧
    (HasDerivAt (fun s ↦ p t s y) (px t x y) x ∧ HasDerivAt (fun s ↦ p t x s) (py t x y) y) ∧
    -- no air is created or lost
    ux t x y + vy t x y = 0 ∧
    -- acceleration of the air = pressure push + friction, along x and along y
    ut t x y + u t x y * ux t x y + v t x y * uy t x y =
      -px t x y + ν * (uxx t x y + uyy t x y) ∧
    vt t x y + u t x y * vx t x y + v t x y * vy t x y =
      -py t x y + ν * (vxx t x y + vyy t x y)

/-- Turns a computed derivative into the wanted one. -/
macro "diff" : tactic => `(tactic|
  (refine DifferentiableAt.hasDerivAt (by fun_prop) |>.congr_deriv ?_; simp; try ring))

/-! ### Shear flow between a still wall `y = 0` and a wall `y = h` moving at speed `U` -/

theorem shear_solves (ν U h : ℝ) :
    SolvesNavierStokes ν Set.univ (fun _ _ y ↦ U * y / h) (fun _ _ _ ↦ 0) (fun _ _ _ ↦ 0) := by
  refine ⟨0, 0, fun _ _ _ ↦ U / h, 0, 0, 0, 0, 0, 0, 0, 0, 0, fun t x y _ ↦ ?_⟩
  refine ⟨⟨?_, ?_, ?_, ?_, ?_⟩, ⟨?_, ?_, ?_, ?_, ?_⟩, ⟨?_, ?_⟩, ?_, ?_, ?_⟩ <;>
    first
    | exact hasDerivAt_const _ _
    | exact (((hasDerivAt_id y).const_mul U).div_const h).congr_deriv (by simp)
    | simp

theorem shear_walls (U h : ℝ) (hh : h ≠ 0) : U * 0 / h = 0 ∧ U * h / h = U := by
  constructor
  · simp
  · field_simp

/-! ### Flow pushed through a channel of height `h` by a pressure drop `G` per unit length -/

theorem channel_solves (ν G h : ℝ) (hν : ν ≠ 0) :
    SolvesNavierStokes ν Set.univ (fun _ _ y ↦ G / (2 * ν) * (y * (h - y))) (fun _ _ _ ↦ 0)
      (fun _ x _ ↦ -G * x) := by
  refine ⟨0, 0, fun _ _ y ↦ G / (2 * ν) * (h - 2 * y), 0, fun _ _ _ ↦ -G / ν, 0, 0, 0, 0, 0,
    fun _ _ _ ↦ -G, 0, fun t x y _ ↦ ?_⟩
  refine ⟨⟨hasDerivAt_const _ _, hasDerivAt_const _ _, ?_, hasDerivAt_const _ _, ?_⟩,
    ⟨hasDerivAt_const _ _, hasDerivAt_const _ _, hasDerivAt_const _ _, hasDerivAt_const _ _,
      hasDerivAt_const _ _⟩, ⟨?_, hasDerivAt_const _ _⟩, ?_, ?_, ?_⟩
  · refine (((hasDerivAt_id y).mul ((hasDerivAt_id y).const_sub h)).const_mul _).congr_deriv ?_
    simp only [id]; ring
  · refine ((((hasDerivAt_id y).const_mul 2).const_sub h).const_mul _).congr_deriv ?_
    field_simp
  · simpa using (hasDerivAt_id x).const_mul (-G)
  · simp
  · simp; field_simp; ring
  · simp

theorem channel_walls (ν G h : ℝ) :
    G / (2 * ν) * (0 * (h - 0)) = 0 ∧ G / (2 * ν) * (h * (h - h)) = 0 := by simp

/-! ### Air meeting a wall head-on (the wall `y = 0` lets air slide) -/

theorem stagnation_solves (ν a : ℝ) :
    SolvesNavierStokes ν Set.univ (fun _ x _ ↦ a * x) (fun _ _ y ↦ -a * y)
      (fun _ x y ↦ -(a ^ 2 * (x ^ 2 + y ^ 2) / 2)) := by
  refine ⟨0, fun _ _ _ ↦ a, 0, 0, 0, 0, 0, fun _ _ _ ↦ -a, 0, 0, fun _ x _ ↦ -(a ^ 2 * x),
    fun _ _ y ↦ -(a ^ 2 * y), fun t x y _ ↦ ?_⟩
  refine ⟨⟨hasDerivAt_const _ _, ?_, hasDerivAt_const _ _, hasDerivAt_const _ _,
    hasDerivAt_const _ _⟩, ⟨hasDerivAt_const _ _, hasDerivAt_const _ _, ?_, hasDerivAt_const _ _,
    hasDerivAt_const _ _⟩, ⟨?_, ?_⟩, ?_, ?_, ?_⟩
  · simpa using (hasDerivAt_id x).const_mul a
  · simpa using (hasDerivAt_id y).const_mul (-a)
  · diff
  · diff
  · ring
  · simp; ring
  · simp; ring

/-! ### A checkerboard of vortices dying away (Taylor 1923) -/

theorem vortices_solve (ν : ℝ) :
    SolvesNavierStokes ν Set.univ (fun t x y ↦ cos x * sin y * exp (-2 * ν * t))
      (fun t x y ↦ -(sin x * cos y * exp (-2 * ν * t)))
      (fun t x y ↦ -((cos (2 * x) + cos (2 * y)) / 4 * exp (-2 * ν * t) ^ 2)) := by
  refine ⟨fun t x y ↦ -2 * ν * (cos x * sin y * exp (-2 * ν * t)),
    fun t x y ↦ -(sin x * sin y * exp (-2 * ν * t)), fun t x y ↦ cos x * cos y * exp (-2 * ν * t),
    fun t x y ↦ -(cos x * sin y * exp (-2 * ν * t)), fun t x y ↦ -(cos x * sin y * exp (-2 * ν * t)),
    fun t x y ↦ 2 * ν * (sin x * cos y * exp (-2 * ν * t)),
    fun t x y ↦ -(cos x * cos y * exp (-2 * ν * t)), fun t x y ↦ sin x * sin y * exp (-2 * ν * t),
    fun t x y ↦ sin x * cos y * exp (-2 * ν * t), fun t x y ↦ sin x * cos y * exp (-2 * ν * t),
    fun t x _ ↦ sin x * cos x * exp (-2 * ν * t) ^ 2, fun t _ y ↦ sin y * cos y * exp (-2 * ν * t) ^ 2,
    fun t x y _ ↦ ?_⟩
  have e (k : ℝ) : HasDerivAt (fun s ↦ k * exp (-2 * ν * s)) (-2 * ν * (k * exp (-2 * ν * t))) t := by
    refine ((((hasDerivAt_id t).const_mul (-2 * ν)).exp).const_mul k).congr_deriv ?_
    simp only [id]; ring
  have c (z k m : ℝ) : HasDerivAt (fun s ↦ -((cos (2 * s) + k) / 4 * m)) (sin z * cos z * m) z := by
    refine (((((hasDerivAt_id z).const_mul 2).cos.add_const k).div_const 4).mul_const m).neg
      |>.congr_deriv ?_
    simp only [id, sin_two_mul]; ring
  refine ⟨⟨e _, ?_, ?_, ?_, ?_⟩, ⟨?_, ?_, ?_, ?_, ?_⟩, ⟨c x _ _, ?_⟩, ?_, ?_, ?_⟩
  · simpa using ((hasDerivAt_cos x).mul_const (sin y)).mul_const (exp (-2 * ν * t))
  · exact ((hasDerivAt_sin y).const_mul (cos x)).mul_const _
  · exact (((hasDerivAt_sin x).mul_const (sin y)).mul_const _).neg
  · simpa using ((hasDerivAt_cos y).const_mul (cos x)).mul_const (exp (-2 * ν * t))
  · exact (e _).neg.congr_deriv (by ring)
  · exact (((hasDerivAt_sin x).mul_const (cos y)).mul_const _).neg
  · exact (((hasDerivAt_cos y).const_mul (sin x)).mul_const (exp (-2 * ν * t))).neg.congr_deriv
      (by ring)
  · exact (((hasDerivAt_cos x).mul_const (cos y)).mul_const (exp (-2 * ν * t))).neg.congr_deriv
      (by ring)
  · exact ((hasDerivAt_sin y).const_mul (sin x)).mul_const _
  · simpa only [add_comm] using c y (cos (2 * x)) (exp (-2 * ν * t) ^ 2)
  · ring
  · linear_combination (-(sin x * cos x * exp (-2 * ν * t) ^ 2)) * sin_sq_add_cos_sq y
  · linear_combination (-(sin y * cos y * exp (-2 * ν * t) ^ 2)) * sin_sq_add_cos_sq x

/-! ### A single spinning vortex that spreads as it ages (Lamb-Oseen)

`F t q` is the turning rate at squared distance `q` from the centre. -/

/-- Any circular flow whose turning rate obeys the spreading law solves the equations. -/
theorem circular_solves (ν : ℝ) (F F₁ F₂ Fₜ P : ℝ → ℝ → ℝ)
    (h₁ : ∀ t q, 0 < t → 0 < q → HasDerivAt (F t) (F₁ t q) q)
    (h₂ : ∀ t q, 0 < t → 0 < q → HasDerivAt (F₁ t) (F₂ t q) q)
    (hₜ : ∀ t q, 0 < t → 0 < q → HasDerivAt (fun s ↦ F s q) (Fₜ t q) t)
    (hP : ∀ t q, 0 < t → 0 < q → HasDerivAt (P t) (F t q ^ 2 / 2) q)
    (law : ∀ t q, 0 < t → 0 < q → Fₜ t q = ν * (8 * F₁ t q + 4 * q * F₂ t q)) :
    SolvesNavierStokes ν {z | 0 < z.1 ∧ 0 < z.2.1 ^ 2 + z.2.2 ^ 2}
      (fun t x y ↦ -(y * F t (x ^ 2 + y ^ 2))) (fun t x y ↦ x * F t (x ^ 2 + y ^ 2))
      (fun t x y ↦ P t (x ^ 2 + y ^ 2)) := by
  refine ⟨fun t x y ↦ -(y * Fₜ t (x ^ 2 + y ^ 2)), fun t x y ↦ -(y * (F₁ t (x ^ 2 + y ^ 2) * (2 * x))),
    fun t x y ↦ -(F t (x ^ 2 + y ^ 2) + y * (F₁ t (x ^ 2 + y ^ 2) * (2 * y))),
    fun t x y ↦ -(y * (F₂ t (x ^ 2 + y ^ 2) * (2 * x) * (2 * x) + F₁ t (x ^ 2 + y ^ 2) * 2)),
    fun t x y ↦ -(6 * y * F₁ t (x ^ 2 + y ^ 2) + 4 * y ^ 3 * F₂ t (x ^ 2 + y ^ 2)),
    fun t x y ↦ x * Fₜ t (x ^ 2 + y ^ 2),
    fun t x y ↦ F t (x ^ 2 + y ^ 2) + x * (F₁ t (x ^ 2 + y ^ 2) * (2 * x)),
    fun t x y ↦ x * (F₁ t (x ^ 2 + y ^ 2) * (2 * y)),
    fun t x y ↦ 6 * x * F₁ t (x ^ 2 + y ^ 2) + 4 * x ^ 3 * F₂ t (x ^ 2 + y ^ 2),
    fun t x y ↦ x * (F₂ t (x ^ 2 + y ^ 2) * (2 * y) * (2 * y) + F₁ t (x ^ 2 + y ^ 2) * 2),
    fun t x y ↦ F t (x ^ 2 + y ^ 2) ^ 2 / 2 * (2 * x),
    fun t x y ↦ F t (x ^ 2 + y ^ 2) ^ 2 / 2 * (2 * y), ?_⟩
  rintro t x y ⟨ht, hq⟩
  change 0 < t at ht
  change 0 < x ^ 2 + y ^ 2 at hq
  have qx : HasDerivAt (fun s ↦ s ^ 2 + y ^ 2) (2 * x) x :=
    (((hasDerivAt_id x).pow 2).add_const _).congr_deriv (by simp)
  have qy : HasDerivAt (fun s ↦ x ^ 2 + s ^ 2) (2 * y) y :=
    (((hasDerivAt_id y).pow 2).const_add _).congr_deriv (by simp)
  have ix := hasDerivAt_id x
  have iy := hasDerivAt_id y
  have ax := (h₁ t _ ht hq).comp x qx
  have ay := (h₁ t _ ht hq).comp y qy
  have bx := (h₂ t _ ht hq).comp x qx
  have byy := (h₂ t _ ht hq).comp y qy
  have l := law t _ ht hq
  refine ⟨⟨((hₜ t _ ht hq).const_mul y).neg, (ax.const_mul y).neg, ?_, ?_, ?_⟩,
    ⟨(hₜ t _ ht hq).const_mul x, ?_, ay.const_mul x, ?_, ?_⟩,
    ⟨(hP t _ ht hq).comp x qx, (hP t _ ht hq).comp y qy⟩, ?_, ?_, ?_⟩
  · exact (iy.mul ay).neg.congr_deriv (by simp)
  · exact ((bx.mul (ix.const_mul 2)).const_mul y).neg.congr_deriv (by simp)
  · exact (ay.add (iy.mul (byy.mul (iy.const_mul 2)))).neg.congr_deriv (by simp; ring)
  · exact (ix.mul ax).congr_deriv (by simp)
  · exact (ax.add (ix.mul (bx.mul (ix.const_mul 2)))).congr_deriv (by simp; ring)
  · exact ((byy.mul (iy.const_mul 2)).const_mul x).congr_deriv (by simp)
  · ring
  · beta_reduce; rw [l]; ring
  · beta_reduce; rw [l]; ring

/-- Turning rate of the Lamb-Oseen vortex; `K` is its circulation divided by `2π`. -/
noncomputable def turning (ν K t q : ℝ) : ℝ := K * (1 - exp (-(q / (4 * ν * t)))) / q

theorem vortex_solves (ν K : ℝ) (hν : 0 < ν) :
    SolvesNavierStokes ν {z | 0 < z.1 ∧ 0 < z.2.1 ^ 2 + z.2.2 ^ 2}
      (fun t x y ↦ -(y * turning ν K t (x ^ 2 + y ^ 2)))
      (fun t x y ↦ x * turning ν K t (x ^ 2 + y ^ 2))
      (fun t x y ↦ ∫ s in (1 : ℝ)..(x ^ 2 + y ^ 2), turning ν K t s ^ 2 / 2) := by
  have ex (t q : ℝ) : HasDerivAt (fun q ↦ exp (-(q / (4 * ν * t))))
      (-(exp (-(q / (4 * ν * t))) / (4 * ν * t))) q :=
    (((hasDerivAt_id q).div_const (4 * ν * t)).neg.exp).congr_deriv (by simp [div_eq_mul_inv])
  have first (t q : ℝ) (hq : 0 < q) : HasDerivAt (turning ν K t)
      (K * (exp (-(q / (4 * ν * t))) / (4 * ν * t) / q -
        (1 - exp (-(q / (4 * ν * t)))) / q ^ 2)) q := by
    refine ((((ex t q).const_sub 1).const_mul K).div (hasDerivAt_id q) hq.ne').congr_deriv ?_
    simp only [id]; field_simp
  refine circular_solves ν (turning ν K)
    (fun t q ↦ K * (exp (-(q / (4 * ν * t))) / (4 * ν * t) / q -
      (1 - exp (-(q / (4 * ν * t)))) / q ^ 2))
    (fun t q ↦ K * (-(exp (-(q / (4 * ν * t))) / (4 * ν * t) ^ 2 / q) -
      2 * (exp (-(q / (4 * ν * t))) / (4 * ν * t)) / q ^ 2 +
      2 * (1 - exp (-(q / (4 * ν * t)))) / q ^ 3))
    (fun t q ↦ -(K * exp (-(q / (4 * ν * t))) / (4 * ν * t ^ 2)))
    (fun t q ↦ ∫ s in (1 : ℝ)..q, turning ν K t s ^ 2 / 2)
    (fun t q _ hq ↦ first t q hq) ?_ ?_ ?_ ?_
  · intro t q ht hq
    refine ((((ex t q).div_const (4 * ν * t)).div (hasDerivAt_id q) hq.ne').sub
      (((ex t q).const_sub 1).div ((hasDerivAt_id q).pow 2) (pow_pos hq 2).ne')).const_mul K
      |>.congr_deriv ?_
    simp only [id, Pi.pow_apply]; field_simp; ring
  · intro t q ht hq
    have inner : HasDerivAt (fun s ↦ -(q / (4 * ν * s))) (q / (4 * ν * t ^ 2)) t := by
      refine ((hasDerivAt_const t q).div ((hasDerivAt_id t).const_mul (4 * ν))
        (by simp only [id]; positivity)).neg.congr_deriv ?_
      simp only [id]; field_simp; ring
    refine (((inner.exp.const_sub 1).const_mul K).div_const q).congr_deriv ?_
    field_simp
  · intro t q ht hq
    have smooth : ContinuousOn (fun s ↦ turning ν K t s ^ 2 / 2) (Set.Ioi 0) := fun s hs ↦
      ((((first t s hs).continuousAt).pow 2).div_const 2).continuousWithinAt
    refine intervalIntegral.integral_hasDerivAt_right ?_ ?_ ?_
    · refine (smooth.mono fun s hs ↦ ?_).intervalIntegrable
      exact lt_of_lt_of_le (lt_min one_pos hq) hs.1
    · exact smooth.stronglyMeasurableAtFilter isOpen_Ioi q hq
    · exact smooth.continuousAt (Ioi_mem_nhds hq)
  · intro t q ht hq
    field_simp; ring

/-! ### Checks on the definition itself -/

/-- The definition rejects a wrong formula: a channel flow with the pressure left out. -/
theorem channel_without_pressure_fails :
    ¬ SolvesNavierStokes 1 Set.univ (fun _ _ y ↦ y * (1 - y)) (fun _ _ _ ↦ 0) (fun _ _ _ ↦ 0) := by
  rintro ⟨ut, ux, uy, uxx, uyy, vt, vx, vy, vxx, vyy, px, py, h⟩
  have slope (y : ℝ) : uy 0 0 y = 1 - 2 * y := by
    refine (h 0 0 y trivial).1.2.2.1.unique ?_
    exact ((hasDerivAt_id y).mul ((hasDerivAt_id y).const_sub 1)).congr_deriv (by simp; ring)
  obtain ⟨⟨a, b, -, c, d⟩, -, ⟨e, -⟩, -, f, -⟩ := h 0 0 0 trivial
  have a' := a.unique (hasDerivAt_const _ _)
  have b' := b.unique (hasDerivAt_const _ _)
  have e' := e.unique (hasDerivAt_const _ _)
  have flat : (fun s ↦ ux 0 s 0) = fun _ ↦ 0 :=
    funext fun s ↦ (h 0 s 0 trivial).1.2.1.unique (hasDerivAt_const _ _)
  have c' : uxx 0 0 0 = 0 := by rw [flat] at c; exact c.unique (hasDerivAt_const _ _)
  have d' : uyy 0 0 0 = -2 := by
    rw [show (fun s ↦ uy 0 0 s) = fun s ↦ 1 - 2 * s from funext slope] at d
    exact d.unique (((hasDerivAt_id (0 : ℝ)).const_mul 2).const_sub 1 |>.congr_deriv (by simp))
  rw [a', b', c', d', e'] at f
  norm_num at f

/-! ### A straight piece of vortex line (the building block of the aeroplane's wake)

Biot-Savart adds up `h / (s² + h²)^(3/2)` along the line, seen from distance `h`. -/

theorem segment_integral (h a b : ℝ) (hh : 0 < h) :
    ∫ s in a..b, h / (s ^ 2 + h ^ 2) ^ (3 / 2 : ℝ) =
      (b / √(b ^ 2 + h ^ 2) - a / √(a ^ 2 + h ^ 2)) / h := by
  have pos (s : ℝ) : 0 < s ^ 2 + h ^ 2 := by positivity
  have key (s : ℝ) : HasDerivAt (fun s ↦ s / √(s ^ 2 + h ^ 2) / h)
      (h / (s ^ 2 + h ^ 2) ^ (3 / 2 : ℝ)) s := by
    have r : (s ^ 2 + h ^ 2) ^ (3 / 2 : ℝ) = (s ^ 2 + h ^ 2) * √(s ^ 2 + h ^ 2) := by
      rw [show (3 / 2 : ℝ) = 1 + 1 / 2 by norm_num, rpow_add (pos s), rpow_one, ← sqrt_eq_rpow]
    have q : 0 < √(s ^ 2 + h ^ 2) := sqrt_pos.2 (pos s)
    refine (((hasDerivAt_id s).div ((((hasDerivAt_id s).pow 2).add_const (h ^ 2)).sqrt
      (pos s).ne') q.ne').div_const h).congr_deriv ?_
    have sq : √(s ^ 2 + h ^ 2) ^ 2 = s ^ 2 + h ^ 2 := sq_sqrt (pos s).le
    have := pos s
    rw [r]; simp only [id, Pi.pow_apply]
    generalize √(s ^ 2 + h ^ 2) = w at q sq ⊢
    rw [← sq]; field_simp; push_cast; ring_nf; linear_combination 2 * sq
  rw [intervalIntegral.integral_eq_sub_of_hasDerivAt (fun s _ ↦ key s)]
  · ring
  · refine (Continuous.intervalIntegrable ?_ _ _)
    exact continuous_const.div ((by fun_prop : Continuous fun s : ℝ ↦ s ^ 2 + h ^ 2).rpow_const
      fun s ↦ Or.inl (pos s).ne') fun s ↦ (rpow_pos_of_pos (pos s) _).ne'

end SmokeTunnel
