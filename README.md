# Wind Tunnel Simulator

Smoke Tunnel is a free wind tunnel simulator that runs in your browser. It solves the equations of moving air while you watch, for a flapping wing, whole aeroplanes, cars, lorries, shock waves, water waves and more.

![The Road vehicles tab: a car at 100 km/h with arrows coloured by air speed in a large window, the live equation, and a control desk below with sliders, keys and two rows of tubes for lift and drag](docs/pictures/screen-road-vehicles.jpg)

**To start:** download the folder and open `index.html`. There is nothing to install or build, and it works without the internet. You need a browser with WebGL 2.

[Aircraft](#aircraft) | [Road vehicles](#road-vehicles) | [Gases](#gases) | [Fluids](#fluids) | [Features](#features) | [Equations](#equations) | [How far to trust it](#how-far-to-trust-it) | [Tests](#tests)

> **About the moving pictures.** The flows below are not artist's impressions. A script runs this project's own solvers and formulas and lets each arrow follow the air they give. Steady scenes show one settled moment, road vehicles show the average air along the middle of the road, and each picture runs at its own pace. The live page moves in real time and shows far more arrows. If your device asks for less motion, the pictures stay still.

## The screen

The air fills one large window, as in a real tunnel. Everything you touch sits on a desk below it. Lift and drag rise and fall in two rows of tubes, after the boards of liquid-filled tubes that [wind tunnels used to read pressure](https://www.space.com/17426-manometer-board-setup-in-supersonic-wind-tunnel.html). Orange spins anticlockwise and violet clockwise. Red and blue are kept for pressure and heat.

## What is in it

| Tab | Scenes | How the air is found |
| --- | --- | --- |
| Aircraft | Flapping wing, whole aeroplane | Flow equations on a moving mesh; a vortex lattice for the aeroplane |
| Road vehicles | Car, lorry, race car, two vans in a slipstream | A three-dimensional flow solver on boxes |
| Gases | Sharp wing, round nose, nozzle, shock tube, sound | A compressible flow solver; exact formulas for the last two |
| Fluids | Cylinder, water waves, rising heat, mixing layers, five basic flows | Flow solvers; exact formulas for waves and basic flows |

### Aircraft

![The Aircraft tab: a flapping wing and the row of vortices behind it, orange and violet by spin, above a desk with sliders, keys and tubes](docs/pictures/screen-aircraft.jpg)

<table>
<tr>
<td width="50%" valign="top"><img src="docs/pictures/flapping.svg" width="100%" alt="A flapping wing pushes itself along. The wing beats up and down and twists. It leaves a row of vortices that drive a jet backwards."><br><b>Flapping wing</b><br>Set the height, rate and twist of the beat. With the right mix the wing pushes itself forward, as birds and fish do.</td>
<td width="50%" valign="top"><img src="docs/pictures/aeroplane.svg" width="100%" alt="Light aeroplane in the wind. Air passes the whole aeroplane. Red arrows start at the wingtips and wind up into two trailing vortices."><br><b>Aeroplane</b><br>Move the ailerons, elevator and rudder and see which way it would turn. Look from an angle, the side, the front or the top.</td>
</tr>
<tr>
<td width="50%" valign="top"><img src="docs/pictures/engines.svg" width="100%" alt="What the engines do to the air. Each propeller draws air in and throws it back as a narrower, faster stream."><br><b>Engines</b><br>Switch the engines off, or set their thrust to 1, 2 or 3 times the drag. Propellers and jets both throw air back.</td>
</tr>
</table>

### Road vehicles

<table>
<tr>
<td width="50%" valign="top"><img src="docs/pictures/car.svg" width="100%" alt="A car on the road. Air is stopped at the bumper, speeds up over the roof and leaves a slow wake behind. The road and wheels move with the wind."><br><b>Car</b><br>Speed from 20 to 200 km/h, in air or in anything up to 10,000 times as thick. The page gives drag in newtons and the power it takes.</td>
<td width="50%" valign="top"><img src="docs/pictures/lorry.svg" width="100%" alt="A lorry and its roof fairing. The sloping fairing on the cab lifts air over the box. A large slow wake follows the flat back doors."><br><b>Lorry</b><br>Put the roof fairing on or take it off, and compare the wake.</td>
</tr>
<tr>
<td width="50%" valign="top"><img src="docs/pictures/racer.svg" width="100%" alt="A race car pressed onto the road. The wings throw air upward and are pushed down in return."><br><b>Race car</b><br>Change the angle of the rear wing and see how hard the car is pressed onto the road.</td>
<td width="50%" valign="top"><img src="docs/pictures/convoy.svg" width="100%" alt="Two vans, one behind the other. The second van drives in the slow air left by the first, so it is held back less."><br><b>Slipstream</b><br>Change the gap between two vans and see how much the first one shelters the second.</td>
</tr>
</table>

### Gases

In the first two pictures, grey shows where the density changes suddenly, as in a schlieren photograph.

<table>
<tr>
<td width="50%" valign="top"><img src="docs/pictures/diamond.svg" width="100%" alt="A sharp wing faster than sound. Gas is turned all at once by thin slanted shocks at the nose, fans out round the middle corners and is turned back at the tail."><br><b>Sharp wing</b><br>Mach 1.4 to 4, nose angle 4 to 20°. Solved shocks and fans stand beside the exact answer.</td>
<td width="50%" valign="top"><img src="docs/pictures/nose.svg" width="100%" alt="A round nose faster than sound. A blunt nose cannot hold a shock on its tip, so a curved shock stands off in front of it."><br><b>Round nose</b><br>A blunt nose pushes its shock ahead of it. The page gives the gap and the heat.</td>
</tr>
<tr>
<td width="50%" valign="top"><img src="docs/pictures/nozzle.svg" width="100%" alt="Gas rushing through a nozzle. Gas speeds up to the speed of sound at the throat, goes on faster than sound, and drops back through a shock."><br><b>Nozzle</b><br>Lower the outside pressure and the flow goes past the speed of sound. The shock moves towards the exit.</td>
<td width="50%" valign="top"><img src="docs/pictures/tube.svg" width="100%" alt="A thin wall bursts between two gases. Squeezed gas on the left is let go. A shock runs right, a widening wave runs left, and the gas between them moves along."><br><b>Shock tube</b><br>Squeeze the left side up to 20 times harder, then let the wall burst.</td>
</tr>
<tr>
<td width="50%" valign="top"><img src="docs/pictures/sound.svg" width="100%" alt="Sound from a small siren in the wind. Round waves leave the siren and the wind carries them along, so they crowd together ahead of it."><br><b>Sound in a wind</b><br>Waves crowd together on one side and spread out on the other. This is the Doppler effect.</td>
<td width="50%" valign="top"><img src="docs/pictures/sound-cone.svg" width="100%" alt="Sound left behind: the Mach cone. The wind is faster than sound, so every wave is swept back inside a cone."><br><b>Faster than sound</b><br>Past Mach 1 every wave is swept into a cone, and there is no warning ahead of it.</td>
</tr>
</table>

### Fluids

<table>
<tr>
<td width="50%" valign="top"><img src="docs/pictures/cylinder.svg" width="100%" alt="Vortices behind a cylinder. Air peels off one side of the cylinder, then the other. Orange spins anticlockwise and violet clockwise."><br><b>Cylinder</b><br>Reynolds number 20 to 180. At the low end the wake is still. Higher up, vortices peel off in a steady rhythm.</td>
<td width="50%" valign="top"><img src="docs/pictures/cylinder-spin.svg" width="100%" alt="A spinning cylinder. The dot shows the cylinder turning. It drags air round with it, the wake leans to one side and the cylinder is pushed the other way."><br><b>Spinning cylinder</b><br>Spin it either way. The dot shows how it turns, and the wake leans.</td>
</tr>
<tr>
<td width="50%" valign="top"><img src="docs/pictures/waves.svg" width="100%" alt="Waves rolling over water. The wave moves to the right but each bit of water only goes round in a circle and comes back."><br><b>Water waves</b><br>Change the length, height and depth. The wave travels, but each bit of water only goes round.</td>
<td width="50%" valign="top"><img src="docs/pictures/heat.svg" width="100%" alt="Warm fluid rising, cold fluid sinking. The lower plate is warm and the upper one cold. The fluid turns over in rolls that carry the heat across."><br><b>Rising heat</b><br>Turn up the Rayleigh number until still fluid breaks into rolls. Choose air or water.</td>
</tr>
<tr>
<td width="50%" valign="top"><img src="docs/pictures/mixing.svg" width="100%" alt="Two layers sliding past each other. The upper layer goes right and the lower one left. The join between them rolls up into swirls."><br><b>Mixing layers</b><br>Two layers slide past each other and roll up. Make the upper one lighter and the swirls stop.</td>
<td width="50%" valign="top"><img src="docs/pictures/shear.svg" width="100%" alt="Air dragged by a moving wall. The top wall moves and the lower one stays still. Speed grows evenly from one to the other."><br><b>Shear</b><br>A moving wall drags the air along, layer by layer.</td>
</tr>
<tr>
<td width="50%" valign="top"><img src="docs/pictures/channel.svg" width="100%" alt="Air pushed along a channel. Pressure pushes evenly and both walls hold back, so the air is fastest in the middle."><br><b>Channel</b><br>Pressure drives air between two walls, fastest in the middle.</td>
<td width="50%" valign="top"><img src="docs/pictures/stagnation.svg" width="100%" alt="Air meeting a wall head-on. Air falls towards the wall and turns aside. Pressure is highest where it stops."><br><b>Head-on</b><br>Air meets a wall, stops at one point and turns aside.</td>
</tr>
<tr>
<td width="50%" valign="top"><img src="docs/pictures/vortex.svg" width="100%" alt="A vortex spreading out. Air near the middle turns fast and air further out turns slowly. Friction spreads the spinning core."><br><b>Vortex</b><br>A tight whirl spreads out. Set its friction to zero and it turns for ever.</td>
<td width="50%" valign="top"><img src="docs/pictures/vortices.svg" width="100%" alt="A checkerboard of vortices. Neighbours spin opposite ways and hold each other in place while friction wears them all down."><br><b>Array of vortices</b><br>A checkerboard of whirls that wears down evenly. Engineers test solvers with it.</td>
</tr>
</table>

## Features

**Eight layers** can be shown, most of them together: mesh, velocity, pressure, vorticity, viscosity, arrows, smoke lines and the equation. Here are six of them on the same wake.

<img src="docs/pictures/layers.svg" width="100%" alt="Things to draw. The same wake shown six ways: mesh, velocity, smoke lines, pressure, vorticity and viscosity.">

<table>
<tr>
<td width="50%" valign="top"><img src="docs/pictures/equation.svg" width="100%" alt="The equation, live. Bars show what each term of the Navier-Stokes equation is worth at one spot behind the cylinder. The two green terms always add up to the two gold ones."><br><b>The equation, live</b><br>The four parts of the Navier-Stokes equation, measured at one spot while the air moves. The page also says how far the two sides differ.</td>
<td width="50%" valign="top"><img src="docs/pictures/width.svg" width="100%" alt="Flat or in 3D. The flat slice opens into a length of cylinder. Every slice across the width is the same, because these flows are solved in two dimensions."><br><b>Flat or 3D</b><br>Flat scenes open into three dimensions. Drag to walk around, scroll to zoom.</td>
</tr>
<tr>
<td width="50%" valign="top"><img src="docs/pictures/pace.svg" width="100%" alt="Slow motion. The same wake at full speed, at a quarter and at a tenth."><br><b>Slow motion</b><br>Play at full speed, 1/2, 1/4 or 1/10, pause, or go one step at a time. The solution does not change, only the playing.</td>
<td width="50%" valign="top"><img src="docs/pictures/numbers.svg" width="100%" alt="Lift, drag and statistics. Lift swings once per beat and drag twice. The panel gives the average, the least and the most."><br><b>Tubes and statistics</b><br>The tubes on the desk follow lift and drag as they change. The panel gives now, average, least, most, swing and rhythm. A flow that beats is averaged over whole beats.</td>
</tr>
<tr>
<td width="50%" valign="top"><img src="docs/pictures/measure.svg" width="100%" alt="Measure at a point. A line across the wake shows how fast the air passes at each height, with a dip behind the cylinder that swings with the vortices."><br><b>Measure</b><br>Pick a point, follow its speed and pressure, and draw the speed profile through it.</td>
<td width="50%" valign="top"><img src="docs/pictures/weather.svg" width="100%" alt="Weather. Six kinds of day change the weight of the air, and so the push on everything in it. In a storm the push rises and falls with the gusts."><br><b>Weather</b><br>Six ready-made days, or set temperature, height, humidity and gusts yourself. Results stand beside a standard day.</td>
</tr>
<tr>
<td width="50%" valign="top"><img src="docs/pictures/models.svg" width="100%" alt="Real models. Outlines of real cars and plans of real aeroplanes from the catalogue, one after another."><br><b>Real models</b><br>Choose by maker, year and type: 552 aeroplanes, 6,004 cars from 317 makers, 321 lorries, buses, pickups and vans, and 311 race cars. If yours is missing, start from a similar one and change its sizes.</td>
<td width="50%" valign="top"><img src="docs/pictures/calculate.svg" width="100%" alt="Calculators. Across a shock the pressure jumps more and more as the Mach number rises, while the gas always drops below the speed of sound."><br><b>Calculators</b><br>Reynolds and Mach number, lift or drag, shocks and fast gas, and water waves.</td>
</tr>
<tr>
<td width="50%" valign="top"><img src="docs/pictures/hide.svg" width="100%" alt="Hide any part, or all of it. The parts of the screen leave one by one until only the flow is left, then come back."><br><b>Hide</b><br>Hide any part of the screen, or press H for the flow alone, full screen.</td>
<td width="50%" valign="top"><img src="docs/pictures/teach.svg" width="100%" alt="Questions for a class. Which way is a clockwise spinning cylinder pushed? Up. Its skin drags air over the top, so air leaves heading down, and the cylinder is pushed the other way. Watch the dot."><br><b>Teach</b><br>Questions for every tab with a setting that shows the answer, and a worksheet to print.</td>
</tr>
<tr>
<td width="50%" valign="top"><img src="docs/pictures/download.svg" width="100%" alt="Take it with you. Pictures as SVG or PNG, the flow and the tubes as numbers for a spreadsheet."><br><b>Download</b><br>Pictures as SVG or PNG. The flow, the tubes and a measured point as CSV.</td>
<td width="50%"></td>
</tr>
</table>

Also on the page:

- **Finer mesh**, which solves on a finer mesh.
- **Lessons**, short ones for every tab. Each lesson sets the sliders for you.
- **Few, usual or many arrows** in the flat scenes.
- **Phones and small screens**, keyboard control, and a calmer version for people who ask for less motion.

## Equations

These are the equations the code uses, with the file each one lives in. **Solved** means worked out step by step on a mesh. **Exact** means the formula itself is drawn. **Modelled** means a rule of thumb stands in for something too small or too costly to solve. **Proved** means the formula has a proof in Lean, listed under [Proofs](#proofs).

Symbols used throughout: $`\mathbf u = (u, v, w)`$ velocity, $`p`$ pressure, $`\rho`$ density, $`\nu`$ kinematic viscosity (how strongly the fluid rubs), $`t`$ time.

### Slow air: the Navier-Stokes equations

Solved in `flow.js` (two dimensions) and `air3.js` (three dimensions). The first line is Newton's second law for a bit of air. The second says air is neither made nor lost.

```math
\frac{\partial \mathbf u}{\partial t} + (\mathbf u \cdot \nabla)\,\mathbf u = -\frac{1}{\rho}\nabla p + \nu \nabla^2 \mathbf u, \qquad \nabla \cdot \mathbf u = 0
```

The four parts of the first line are the four bars of the equation strip: change here, carried along, pressure, viscosity. The two-dimensional solver uses finite elements on a mesh that moves with the wing, streamline-upwind stabilisation and a pressure projection. The three-dimensional one uses boxes, with the speeds kept on their faces. More: [Navier-Stokes equations](https://en.wikipedia.org/wiki/Navier%E2%80%93Stokes_equations).

### Turbulence and walls

Modelled. Eddies too small for the mesh act like extra viscosity $`\nu_t`$, where $`|S|`$ is how fast the air is being sheared.

| What | Rule | File |
| --- | --- | --- |
| Mixing length, for the flapping wing | $`\nu_t = l^2 \lvert S \rvert`$, with $`l`$ from $`0.10`$ of a triangle near the wing to $`0.17`$ far away, at least $`0.09`$ of the layer on the skin, and at most $`0.41`$ of the distance to it. [Where these come from](docs/checks.md) | `flow.js` |
| Smagorinsky, for vehicles | $`\nu_t = (0.11\,\Delta)^2 \lvert S \rvert`$, with $`\Delta`$ the box size | `air3.js` |
| [Law of the wall](https://en.wikipedia.org/wiki/Law_of_the_wall), for the flapping wing's skin | $`u^* = \dfrac{0.41\,U}{\ln(9.8\,y\,u^*/\nu)}`$ | `flow.js` |
| Skin friction on rounded vehicles | coefficient $`0.004`$ | `air3.js` |

### Aeroplane: vortices and engines

The wing, tail and fin are covered with vortices (`lattice.js`). Each straight piece of vortex moves the air by the [Biot-Savart law](https://en.wikipedia.org/wiki/Vortex_lattice_method). Here $`\mathbf a`$ and $`\mathbf b`$ run from its two ends to the point, and $`\mathbf l`$ is the piece itself. The integral behind it is proved.

```math
\mathbf v = \frac{\Gamma}{4\pi}\,\frac{\mathbf a \times \mathbf b}{\lvert \mathbf a \times \mathbf b \rvert^2}\;\mathbf l \cdot \left(\frac{\mathbf a}{\lvert \mathbf a \rvert} - \frac{\mathbf b}{\lvert \mathbf b \rvert}\right)
```

The strengths $`\Gamma`$ are chosen so that no air goes through any panel. The force on each piece follows the Kutta-Joukowski law, and induced drag is read off the wake far behind:

```math
\mathbf F = \rho\,\Gamma\,\mathbf V \times \mathbf l
```

Engines follow [Froude's actuator disc](https://en.wikipedia.org/wiki/Momentum_theory) (`plane-solid.js`). With thrust $`T`$ on a disc of area $`A`$, the stream far behind is

```math
V_{\text{far}} = V\sqrt{1 + c}, \qquad c = \frac{T}{\tfrac12 \rho V^2 A}
```

and half of the gain has already happened at the disc. Wing sections have the [NACA four-digit](https://en.wikipedia.org/wiki/NACA_airfoil) thickness, with $`x`$ along the chord and $`\tau`$ the thickness as a share of it:

```math
y = 5\tau\left(0.2969\sqrt{x} - 0.126x - 0.3516x^2 + 0.2843x^3 - 0.1036x^4\right)
```

### Flapping wing

The wing in `flow.js` rises by $`H\sin\varphi`$ and twists by $`\theta\cos\varphi`$, with $`\varphi`$ growing by $`2\pi f`$ each unit of time. How well it pushes depends mostly on the Strouhal number, $`2Hf/V`$. Small beats are tested against Theodorsen's thin-wing theory.

### Fast gas: the Euler equations

Solved in `gas.js` for the sharp wing, the round nose and the nozzle. Mass, momentum and energy are kept, and friction is left out. Here $`E`$ is energy per unit volume and $`\gamma = 1.4`$ for air.

```math
\frac{\partial}{\partial t}\begin{pmatrix}\rho\\ \rho\mathbf u\\ E\end{pmatrix} + \nabla\cdot\begin{pmatrix}\rho\mathbf u\\ \rho\mathbf u\otimes\mathbf u + p\,\mathbf I\\ (E+p)\,\mathbf u\end{pmatrix} = 0, \qquad E = \frac{p}{\gamma-1} + \tfrac12\rho\lvert\mathbf u\rvert^2
```

The flow between cells comes from an [HLLC approximate Riemann solver](https://en.wikipedia.org/wiki/Riemann_solver), second order in space and time. Close to strong shocks the plainer HLL rule takes over.

### Gas laws

Exact, in `gas-laws.js`. They check the solver and drive the calculator. Source: [NACA Report 1135](https://www.nasa.gov/wp-content/uploads/2023/03/equations-tables-charts-compressibleflow-report-1135.pdf). $`M`$ is the Mach number, 1 is ahead of a shock and 2 is behind it.

| What | Law |
| --- | --- |
| Gas brought gently to rest | $`\dfrac{T_0}{T} = 1 + \dfrac{\gamma-1}{2}M^2, \quad \dfrac{p_0}{p} = \left(\dfrac{T_0}{T}\right)^{\gamma/(\gamma-1)}`$ |
| Pressure across a shock (proved) | $`\dfrac{p_2}{p_1} = 1 + \dfrac{2\gamma}{\gamma+1}(M_1^2 - 1)`$ |
| Density across a shock (proved) | $`\dfrac{\rho_2}{\rho_1} = \dfrac{(\gamma+1)M_1^2}{(\gamma-1)M_1^2+2}`$ |
| Mach number after a shock (proved) | $`M_2^2 = \dfrac{(\gamma-1)M_1^2+2}{2\gamma M_1^2-(\gamma-1)}`$ |
| Slanted shock at angle $`\beta`$, turning gas by $`\theta`$ | $`\tan\theta = 2\cot\beta\,\dfrac{M^2\sin^2\beta-1}{M^2(\gamma+\cos2\beta)+2}`$ |
| Prandtl-Meyer fan | $`\nu(M) = \sqrt{\tfrac{\gamma+1}{\gamma-1}}\,\arctan\sqrt{\tfrac{\gamma-1}{\gamma+1}(M^2-1)} - \arctan\sqrt{M^2-1}`$ |
| Duct area over throat area (least at Mach 1, proved) | $`\dfrac{A}{A^*} = \dfrac1M\left[\dfrac{2}{\gamma+1}\left(1+\dfrac{\gamma-1}{2}M^2\right)\right]^{\frac{\gamma+1}{2(\gamma-1)}}`$ |
| Gap ahead of a round nose, in radii (Billig's fit to experiments) | $`0.386\,e^{4.67/M^2}`$ |
| Mach cone | $`\sin\mu = 1/M`$ |

In the Prandtl-Meyer row $`\nu`$ is an angle, not viscosity.

The shock tube (`more-exact.js`) joins these: a shock runs one way, a fan the other, and the edge between the two gases sits where pressure and speed agree on both sides.

### Sound in a wind

Exact and proved, in `more-exact.js`. The speed potential $`\phi`$ of a small sound in wind $`U`$, with speed of sound $`c`$, obeys

```math
\left(\frac{\partial}{\partial t} + U\frac{\partial}{\partial x}\right)^2\phi = c^2\,\nabla^2\phi, \qquad p = -\rho\left(\frac{\partial\phi}{\partial t} + U\frac{\partial\phi}{\partial x}\right)
```

### Water waves

Exact for small waves and proved, in `more-exact.js`. More: [Airy wave theory](https://en.wikipedia.org/wiki/Airy_wave_theory). Here $`k = 2\pi/\text{wavelength}`$, $`d`$ is the depth, $`\omega`$ how fast the wave cycles, and $`g = 9.81`$.

```math
\omega^2 = g k\tanh(kd), \qquad \text{speed} = \frac{\omega}{k} \;\to\; \sqrt{g/k}\ \text{(deep)}, \quad \sqrt{gd}\ \text{(shallow)}
```

### Heat and layers

Solved in `fluid.js` with the [Boussinesq approximation](https://en.wikipedia.org/wiki/Boussinesq_approximation_(buoyancy)): density matters only through weight. $`\omega`$ is spin, $`\theta`$ warmth (or lightness), $`b`$ how strongly it lifts, and $`\kappa`$ how fast warmth spreads.

```math
\frac{\partial\omega}{\partial t} + \mathbf u\cdot\nabla\omega = b\,\frac{\partial\theta}{\partial x} + \nu\nabla^2\omega, \qquad \frac{\partial\theta}{\partial t} + \mathbf u\cdot\nabla\theta = \kappa\nabla^2\theta
```

Two numbers decide what happens. Rolls can begin above $`\mathrm{Ra} = 27\pi^4/4 \approx 657.5`$ between smooth plates. Swirls cannot grow where $`\mathrm{Ri}`$ is above $`1/4`$ everywhere.

```math
\mathrm{Ra} = \frac{b\,\Delta\theta\,h^3}{\nu\kappa}, \qquad \mathrm{Ri} = \frac{b\,\partial\theta/\partial y}{(\partial u/\partial y)^2}
```

### Five basic flows

Exact and proved, in `exact.js`.

| Flow | Formula |
| --- | --- |
| Shear, wall speed $`U`$, gap $`h`$ | $`u = Uy/h`$ |
| Channel, pressure drop $`G`$ | $`u = \dfrac{G}{2\nu}\,y(h-y), \quad p = -Gx`$ |
| Head-on, strength $`a`$ | $`u = ax, \quad v = -ay, \quad p = -\tfrac12a^2(x^2+y^2)`$ |
| Vortex (Lamb-Oseen), total spin $`\Gamma`$ | $`u_\theta = \dfrac{\Gamma}{2\pi r}\left(1 - e^{-r^2/4\nu t}\right)`$ |
| Array of vortices (Taylor-Green) | $`u = \cos x\sin y\;e^{-2\nu t}, \quad v = -\sin x\cos y\;e^{-2\nu t}, \quad p = -\tfrac14(\cos2x+\cos2y)\,e^{-4\nu t}`$ |

Density is 1 in these flows, and the head-on pressure is measured from the point where the air stops.

### Weather

In `weather.js`. $`T`$ is in kelvin, $`C`$ in degrees Celsius and $`H`$ is height in metres.

| What | Formula |
| --- | --- |
| [Air pressure at a height](https://en.wikipedia.org/wiki/Barometric_formula) (standard atmosphere) | $`p = 101325\,(1 - 0.0065H/288.15)^{5.25588}`$ |
| Density of damp air (Dalton) | $`\rho = \dfrac{p-e}{287.05\,T} + \dfrac{e}{461.5\,T}`$ |
| Steam in full air (Tetens); $`e`$ is this times the humidity | $`610.78\,\exp\dfrac{17.27\,C}{C+237.3}`$ |
| Viscosity (Sutherland) | $`\mu = \dfrac{1.458\times10^{-6}\,T^{1.5}}{T+110.4}, \quad \nu = \mu/\rho`$ |
| Speed of sound | $`a = \sqrt{1.4\,p/\rho}`$ |
| Gusts up to a share $`g`$ of the wind (made up for this page) | $`g\,[0.5\sin0.62t + 0.3\sin(1.37t+1) + 0.2\sin(2.71t+2)]`$ |

### Numbers engineers compare

```math
F = \tfrac12\rho V^2 A\,C, \qquad \mathrm{Re} = \frac{VL}{\nu}, \qquad M = \frac{V}{a}, \qquad P = FV
```

$`F`$ is lift or drag, $`C`$ its coefficient, $`A`$ the area, $`L`$ a length and $`P`$ the power needed.

## How far to trust it

| Check | Here | Expected |
| --- | --- | --- |
| Rhythm of a standard cylinder test (Strouhal number) | 0.303 | 0.295 to 0.305 |
| Shock at Mach 2: pressure, density, Mach number after it | 4.500, 2.667, 0.5774 | the same |
| Diamond wing at Mach 2, drag coefficient | 0.071 | 0.073 |
| Rolls begin between | Rayleigh 640 and 680 | 657.5 |
| Swept wing from a textbook, lift per radian | 3.444 | 3.443 |
| Small flapping beat, swing in lift | 0.222 | 0.232 |
| Friction on a still wing at Reynolds number 1,000,000 | 0.0079 | 0.0089, a flat plate |

**Good for:** building intuition, teaching, and seeing which way a change pushes the numbers.

**Not good for:** designing anything, or comparing real models. On 20 cars with a published drag coefficient, the solved drag was 1.36 times too high on average and **did not put them in the right order**. The flat scenes are two-dimensional, turbulence is modelled, and rain is not worked out.

[docs/checks.md](docs/checks.md) lists every check and every known limit. Read it before trusting a number.

## Proofs

Mathlib has no fluid mechanics of its own, so the equations are stated here with its derivatives.

- `proofs/Flows.lean`: each basic flow solves the incompressible Navier-Stokes equations, and the formula for a straight piece of vortex.
- `proofs/Gases.lean`: the shock formulas conserve mass, momentum and energy; a shock slows the gas to below the speed of sound; the fan in the shock tube solves the gas equations; a nozzle is narrowest at Mach 1; travelling sound and water waves solve their equations; and the formula for the heating at which a layer between smooth plates turns over, (s + π²)³/s, is never below 27π⁴/4 (that the formula describes the layer is textbook theory, not proved here).

`sh proofs/check.sh` compiles both and lists what each theorem rests on: only `propext`, `Classical.choice` and `Quot.sound`. The separate kernel replay (`leanchecker`) crashes on this version of macOS and has not been run. The proofs cover the formulas. The JavaScript that types them in, and all the solvers, are tested and not proved.

## Where the models come from

`catalogue/` holds the scripts that made the lists. They are not needed to run the page.

| Step | Script | Source |
| --- | --- | --- |
| Sizes, weights, years | `planes.py`, `roads.py`, `tables.py`, `wikitext.py`, `finish.py` | Wikipedia (CC BY-SA 4.0) and Wikidata (CC0) |
| Which car a photo shows | `photos.py` | Titles and categories on Wikimedia Commons |
| The car's edge as a smooth curve | `curves.py` | Cut-out by Apple's Vision library, then traced by VectorCraft from the ArtCraft suite |
| Outline, wheels, windows, paint | `outline.py`, `outlines.py` | Measured on that curve, then fitted to the published length and height |
| Famous cars with no usable side photo | `drawn.py` | Drawn by hand, and labelled so on the page |
| Packing and lending outlines | `book.py` | Writes `index_files/outlines-cars.js` and the credits |

`photo-notes.json` lists photos I looked at and refused, such as a wrong generation or an open door. No photo is in this repository; every one used is credited with its author and licence in [catalogue/PHOTOS.md](catalogue/PHOTOS.md). The catalogue covers what open data describes with enough figures, not every car ever made.

## Files

| In `index_files/` | Job |
| --- | --- |
| `base.js`, `mesher.js`, `linear.js`, `flow.js` | The object every file adds to, triangle meshes, sparse matrices, and the two-dimensional flow equations |
| `bodies.js`, `movers.js` | The outline of the flapping wing, its mesh, and its beat |
| `hull.js`, `plane-solid.js` | Keeps arrows outside the body; where aeroplanes are solid and how their engines push the air |
| `air3.js`, `pressure3.js`, `road3.js`, `road-engine.js` | The three-dimensional solver, and a vehicle placed in it |
| `gas.js`, `gas-laws.js`, `gas-shapes.js`, `more-gas.js` | Compressible flow, the laws it is tested against, and the shapes |
| `fluid.js`, `more-fluid.js`, `exact.js`, `more-exact.js` | Warm and layered fluid; flows with a formula |
| `lattice.js`, `plane.js`, `plane-design.js`, `plane-shape.js` | The aeroplane's surfaces, its solver, and real aeroplanes from published figures |
| `shape3.js`, `road-styles.js`, `road-design.js`, `road-traced.js`, `road-faces.js`, `net3.js` | Vehicles as solids: general bodies, real sizes, photo outlines, makers' features, and the skin |
| `models-planes.js`, `models-roads.js`, `outlines-cars.js`, `garage.js` | The catalogues, and the panel for choosing |
| `engine.js`, `terms.js`, `weather.js` | The background worker, the equation taken apart, the weather |
| `ribbons.js`, `tracers.js`, `haze.js`, `box-air.js`, `vortex-air.js`, `soft-air.js` | Arrows, smoke and coloured air |
| `view.js`, `plane-view.js`, `road-view.js`, `road-paint.js`, `road-models-paint.js`, `span-*.js` | Drawing |
| `scenes*.js`, `controls.js`, `chart.js`, `rhythm.js`, `equation.js`, `pace.js`, `hide.js`, `tools*.js`, `*-app.js` | Words, sliders, tubes and what they say, slow motion, tools, and the tabs |
| `style.css`, `desk.css`, `panels.css`, `fonts/` | The window, the desk, the panels, and the Barlow typeface |

`docs/pictures/` holds the moving pictures on this page and the scripts that draw them.

## Tests

    node tests/mesh.cjs                 # also: engine, exact, plane, spin, gas-laws, weather, weather-road, plane-solid, models, pictures
    node tests/round.cjs 100            # Reynolds number, then an optional spin
    node tests/bodies.cjs heave         # also: flap
    node tests/air3.cjs exact           # also: ball, block 9, egg 9 (boxes across)
    node tests/road3.cjs car            # also: lorry 1, racer 24, convoy 4; then detail, then viscosity
    node tests/sweep.cjs car 0 20 4 1   # setting, km/h, power of ten times air's viscosity, detail
    node tests/terms.cjs exact          # also: cylinder, flapping; points cylinder, flapping, car
    node tests/gas.cjs tube             # also: wedge, nozzle, nose 2 3
    node tests/fluid.cjs grow           # also: kept, heat
    node tests/more.cjs formulas        # also: mixing, speed
    node tests/benchmark.cjs cylinder   # also: force, plate
    node tests/models-road.cjs shape cars 1/8   # every real vehicle keeps its published size; also: trucks, racers
    node tests/models-road.cjs outline          # the solids follow the photo outlines
    PW=... node tests/ui.cjs layout     # the page in a real browser

`PW` must point to a `playwright-core` folder, and Google Chrome must be installed. The parts of `ui.cjs` are: motion, steady, steady-flows, full, tubes, layout, layout-small, small, hide, road, tabs, plane, use, garage, garage-road, garage-small, blocked, equation, air, pace, slow, slow-3d, span, span-flows, span-use, solid, solid-planes, engines, tools, tools-save, tools-days, tools-sky, tools-all, tools-more, gases, waves, fluids. Two can run side by side, except motion, air, pace, slow, slow-3d and span-use, which measure time and must run alone.

To draw the pictures on this page again:

    node docs/pictures/make.cjs         # lists them
    node docs/pictures/make.cjs car     # draws one; "all" draws every one, in a few minutes

## Credits

The idea came from the Explore mode of [Digital Dynamics Studio](https://www.digitaldynamics.studio/explore), and early versions of this project followed its screen closely. The screen, colours, names, shapes, code and settings were since made anew for this project. It is not theirs and they have not endorsed it.

- [Motion](https://motion.dev), MIT, licence beside it in `index_files/`.
- [Barlow](https://github.com/jpt/barlow) typeface, SIL Open Font License 1.1, licence in `index_files/fonts/OFL.txt`.
- Vehicle figures from Wikipedia contributors (CC BY-SA 4.0) and Wikidata (CC0). Photographers are listed in [catalogue/PHOTOS.md](catalogue/PHOTOS.md).

## Licence

**Free to use, but credit Meshaal Alenezi.**

- **Code: [MIT](LICENSE).** Every copy or substantial part must keep the copyright notice with my name.
- **Words and pictures: [CC BY 4.0](LICENSE-CC-BY-4.0.txt).** You must credit me, link to the licence and say what you changed.
- **In a paper, thesis, talk or product, please cite it as:** Meshaal Alenezi (2026). https://github.com/mfala22ss/wind-tunnel-simulator. More forms, including LaTeX, are at the end of [LICENSE](LICENSE), from [CITATION.cff](CITATION.cff).

A few parts belong to others and keep their own terms:

| Part | Licence |
| --- | --- |
| `index_files/motion.js` | MIT, see `index_files/motion-LICENSE.md` |
| `index_files/fonts/` | SIL Open Font License 1.1, see `index_files/fonts/OFL.txt` |
| `index_files/models-planes.js`, `index_files/models-roads.js` | Facts from Wikipedia, [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/), and Wikidata, CC0 |
| `index_files/outlines-cars.js` | Outlines measured in photos from Wikimedia Commons. Each keeps the licence listed for its photo in [catalogue/PHOTOS.md](catalogue/PHOTOS.md) |
| `docs/pictures/models.svg`, `docs/pictures/screen-road-vehicles.jpg` | The same terms where they show those figures and outlines |

Real makers' names are used only to say which vehicle is meant. No maker has endorsed this project.
