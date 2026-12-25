# Sensors and Calibration

<!-- prettier-ignore-start -->
<!-- Formatting is kept by hand: Prettier rewrites underscores inside LaTeX maths. -->

Section: Robotics and autonomous systems · Slug: `sensors-and-calibration`

## Summary

How a robot's sensors actually behave and how to make their numbers trustworthy. Learners model each sensor as a function of the true state plus bias, scale error, misalignment and noise, then estimate those parameters from data they can watch being produced in a live 3-D scene: an IMU turned through six orientations, a magnetometer swept until its ellipsoid becomes a sphere, a virtual checkerboard in front of a simulated camera, a LiDAR and camera brought into agreement, an arm calibrated against its own camera. The course ends with clocks and time offsets, and with how to prove that a calibration is good rather than merely finished. Every lesson runs in the browser; notes cover learners with a real IMU, camera or arm.

## Prerequisites

- `robotics-foundations`: `rotations-and-orientation`, `rigid-body-transforms`, `sensors-and-noise` and `cameras-and-calibration`. This course takes those introductions to working depth.
- `mathematics-for-machine-learning`: `least-squares`, `pseudoinverse`, `jacobians`, `newton-methods`, `multivariate-gaussian`, `covariance-and-correlation`, `computing-the-svd`. Individual lessons list exactly what they need.
- Python with NumPy.

## Conventions

The world (navigation) frame $n$ is right-handed with $z$ up (east-north-up) and body frames are forward-left-up, so gravity is $\mathbf{g}^n = (0, 0, -g)$ and a level accelerometer at rest reads $+g$ on $z$. ${}^{a}\mathbf{T}_{b}$ and ${}^{a}\mathbf{R}_{b}$ take coordinates in frame $b$ to frame $a$. Camera frames are $x$ right, $y$ down, $z$ forward. Datasheets, flight stacks and papers often use north-east-down and forward-right-down instead; lessons that meet them convert once, at the boundary, and say so.

## Modules

1. Sensor models and noise (6 lessons)
2. Inertial and magnetic sensors (6)
3. Altitude and global position (4)
4. Cameras (6)
5. Extrinsic and kinematic calibration (6)
6. Time and validation (5)

Simulations: every lesson embeds a live 3-D simulation (three.js, seeded and replayable), listed under **Labs** by its `sim-` key. Each calibration sim shows residual errors before and after the learner's fit.

---

## Module 1: Sensor models and noise

Module slug: `sensor-models`. Goal: describe any sensor as a measurement model with parameters that can be estimated, and characterise its noise.

**Readings:**
- Thrun, Burgard and Fox (2005), *Probabilistic Robotics*, MIT Press, chapter 6 (robot perception). Core. A clear account of measurement models as probability distributions over readings.
- Barfoot (2024), *State Estimation for Robotics*, 2nd edition, Cambridge University Press, part I; free PDF from the author. Core. Batch least squares and the treatment of biases that this module builds on.
- El-Sheimy, Hou and Niu (2008), "Analysis and modeling of inertial sensors using Allan variance", *IEEE Transactions on Instrumentation and Measurement*. Core. The standard practical reference for reading an Allan deviation plot.
- Smith (1999), *The Scientist and Engineer's Guide to Digital Signal Processing*, 2nd edition, California Technical Publishing; free from the author at dspguide.com, chapters 8 and 9. Intro. The discrete Fourier transform and its use for spectra and frequency response, with no advanced mathematics.

#### 1.1 `why-calibrate` — What calibration is and why it matters
- **Objective:** Distinguish intrinsic, extrinsic and temporal calibration, and trace how an uncalibrated parameter turns into position, heading or map error downstream. Build an error budget for a small sensor rig.
- **Concepts:** intrinsic, extrinsic and temporal parameters; factory versus in-field calibration; systematic versus random error; error propagation through a pipeline; error budgets; when a calibration must be repeated.
- **Prerequisites:** `robotics-foundations/sensors-and-noise`, `robotics-foundations/rigid-body-transforms`
- **Practice:** new problem idea: `error-budget-rss` (combine independent error sources by root-sum-square and return the dominant one)
- **Labs:** `sim-sensor-rig-tour`: a mobile robot carrying an IMU, magnetometer, GNSS antenna, camera and LiDAR; the learner toggles each sensor's calibration error on and off and watches the fused trajectory drift from ground truth.
- **Notation:** $\boldsymbol{\theta}$ (calibration parameters), $\sigma_{\text{total}} = \sqrt{\sum_i \sigma_i^2}$
- **Length:** 20 min

#### 1.2 `measurement-models` — Measurement models: bias, scale, misalignment and noise
- **Objective:** Write a sensor's reading as a deterministic function of the true quantity plus bias, scale factor, cross-axis coupling and noise, and say which terms are constant, slowly varying or random.
- **Concepts:** the measurement equation; additive bias; scale factor and its non-linearity; misalignment and cross-axis sensitivity as a matrix; turn-on bias versus in-run bias; noise as a random process; identifiability of parameters.
- **Prerequisites:** `why-calibrate`, `mathematics-for-machine-learning/affine-maps`, `mathematics-for-machine-learning/random-variables`
- **Practice:** new problem idea: `apply-sensor-model` (apply and invert a 3-axis bias, scale and misalignment model)
- **Labs:** `sim-noise-model-bench`: a single 3-axis sensor on a rotating table; sliders set bias, scale, misalignment and noise, and the learner sees the true and measured vectors diverge in 3-D with live per-axis plots.
- **Notation:** $\tilde{\mathbf{z}} = \mathbf{M}\mathbf{S}\,\mathbf{z} + \mathbf{b} + \boldsymbol{\eta}$, $\mathbf{S} = \operatorname{diag}(s_x, s_y, s_z)$
- **Length:** 25 min

#### 1.3 `noise-and-allan-variance` — Characterising noise with the Allan variance
- **Objective:** Compute an Allan deviation from a long static recording and read off white noise, bias instability and random-walk terms. Choose noise parameters for a filter from it.
- **Concepts:** white noise and angle or velocity random walk; bias instability; rate random walk; the Allan variance over cluster times; the slopes on a log-log plot; how long a recording must be; turning datasheet figures into filter covariances.
- **Prerequisites:** `measurement-models`, `mathematics-for-machine-learning/variance-and-moments`, `mathematics-for-machine-learning/sums-of-random-variables`
- **Practice:** new problem idea: `allan-deviation` (overlapping Allan deviation of a sample series at given cluster sizes)
- **Labs:** `sim-allan-variance`: a gyro sits still on a bench in 3-D while hours of seeded data stream in fast-forward; the learner mixes noise terms and watches each one appear as a slope on the live Allan plot.
- **Notation:** $\sigma_A^2(\tau)$, $\tau$ (cluster time), $N$ (random-walk coefficient), $B$ (bias instability)
- **Length:** 30 min

#### 1.4 `signals-and-frequency-response` — Signals, spectra and frequency response
- **Objective:** Break a sampled signal into sinusoids with the discrete Fourier transform, read a spectrum and a spectrogram, and describe a filter by what it does to the size and timing of each frequency.
- **Concepts:** amplitude, frequency and phase of a sinusoid; the discrete Fourier transform as dot products with sampled cosines and sines, and the complex exponential as shorthand for the pair; frequency bins, resolution and recording length; leakage and windowing; averaged spectra and spectrograms; frequency response as gain and phase at each frequency; the first-order low-pass filter, its time constant and cut-off, and the matching high-pass; decibels and log-frequency plots; a pure delay as a phase lag that grows with frequency.
- **Prerequisites:** `measurement-models`, `mathematics-for-machine-learning/functions-and-graphs`, `mathematics-for-machine-learning/orthogonal-projection`
- **Practice:** new problem idea: `dft-magnitude` (magnitude of each non-negative frequency bin of a real signal, from the definition); new problem idea: `first-order-response` (gain in decibels and phase in degrees of a first-order low-pass filter at given frequencies)
- **Labs:** `sim-sampling-aliasing` (spectrum mode): the same motor mount shakes at a speed the learner sets, with the accelerometer trace and its live spectrum side by side; a low-pass filter or a delay can be switched in, and each spectral peak is seen to shrink or shift in phase.
- **Notation:** $X_k = \sum_{n=0}^{N-1} x_n e^{-j2\pi kn/N}$, $f_k = k f_s/N$, $H(f)$, $|H|$, $\angle H$, $f_c = 1/(2\pi\tau)$
- **Length:** 40 min

#### 1.5 `quantisation-saturation-and-sampling` — Quantisation, saturation and sampling
- **Objective:** Explain how analogue-to-digital conversion, measurement range, sample rate and anti-aliasing filters shape what a sensor reports, and choose settings that keep the signal of interest intact.
- **Concepts:** resolution and quantisation noise; full-scale range and clipping; sample rate and the Nyquist limit; aliasing of vibration; anti-aliasing and digital low-pass filters; group delay; decimation.
- **Prerequisites:** `signals-and-frequency-response`
- **Practice:** new problem idea: `alias-frequency` (the apparent frequency of a tone sampled at a given rate); new problem idea: `quantise-adc` (quantise readings for a given bit depth and range, with clipping)
- **Labs:** `sim-sampling-aliasing`: an accelerometer bolted to a vibrating motor mount; the learner changes motor speed, sample rate, range and filter cut-off and sees aliased vibration and clipping appear in the readings.
- **Notation:** $f_s$, $f_{\text{Nyquist}} = f_s/2$, $\Delta = \text{range}/2^{n}$
- **Length:** 25 min

#### 1.6 `estimating-calibration-parameters` — Estimating calibration parameters
- **Objective:** Pose calibration as linear or nonlinear least squares, solve it with Gauss-Newton or Levenberg-Marquardt, and judge from the parameter covariance whether the data excited every parameter.
- **Concepts:** residuals and cost functions; linear least squares for linear models; Gauss-Newton and Levenberg-Marquardt; Jacobians of measurement models; parameter covariance from the information matrix; observability and excitation; conditioning and scaling of parameters; robust losses for outliers.
- **Prerequisites:** `measurement-models`, `mathematics-for-machine-learning/least-squares`, `mathematics-for-machine-learning/newton-methods`, `mathematics-for-machine-learning/jacobians`
- **Practice:** new problem idea: `gauss-newton-step` (one Gauss-Newton update for a given residual and Jacobian); new problem idea: `levenberg-marquardt-step` (one damped update with a given damping factor)
- **Labs:** `sim-calibration-fit-bench`: a sensor model with chosen hidden parameters and a motion the learner designs; the fit runs live, showing the cost falling, the residuals before and after, and the parameter uncertainty ellipsoid shrinking only along directions the motion excited.
- **Notation:** $\mathbf{r}(\boldsymbol{\theta})$, $\mathbf{J} = \partial\mathbf{r}/\partial\boldsymbol{\theta}$, $\Delta\boldsymbol{\theta} = -(\mathbf{J}^\top\mathbf{J} + \lambda\mathbf{I})^{-1}\mathbf{J}^\top\mathbf{r}$, $\boldsymbol{\Sigma}_{\boldsymbol{\theta}} \approx \sigma^2(\mathbf{J}^\top\mathbf{J})^{-1}$
- **Length:** 35 min

---

## Module 2: Inertial and magnetic sensors

Module slug: `inertial-and-magnetic`. Goal: calibrate accelerometers, gyroscopes and magnetometers with simple procedures and no special equipment.

**Readings:**
- Tedaldi, Pretto and Menegatti (2014), "A robust and easy to implement method for IMU calibration without external equipments", IEEE International Conference on Robotics and Automation (ICRA). Core. A multi-position procedure that calibrates without a turntable.
- Groves (2013), *Principles of GNSS, Inertial, and Multisensor Integrated Navigation Systems*, 2nd edition, Artech House, the inertial sensor chapter. Core. Error models for accelerometers and gyros and how they are specified.
- Vasconcelos, Elkaim, Silvestre, Oliveira and Cardeira (2011), "Geometric approach to strapdown magnetometer calibration in sensor frame", *IEEE Transactions on Aerospace and Electronic Systems* 47(2), pp. 1293-1306, doi:10.1109/TAES.2011.5751259. Advanced. Ellipsoid fitting for hard- and soft-iron effects with a clear geometric view.

#### 2.1 `accelerometer-model` — What an accelerometer measures
- **Objective:** Explain that an accelerometer measures specific force, not acceleration, and use a static reading to recover tilt. Write the full accelerometer error model.
- **Concepts:** specific force; gravity in the body frame; tilt from a static reading; why yaw is unobservable from gravity; bias, scale, misalignment and non-orthogonality; vibration and lever-arm effects.
- **Prerequisites:** `measurement-models`, `robotics-foundations/rotations-and-orientation`
- **Practice:** new problem idea: `tilt-from-accel` (roll and pitch from a static accelerometer reading)
- **Labs:** `sim-imu-six-position` (explore mode): an IMU on a gimbal the learner rotates freely; the gravity vector, the true and measured specific-force vectors and the inferred tilt are drawn in the 3-D scene.
- **Notation:** $\mathbf{f}^b = {}^{b}\mathbf{R}_{n}(\mathbf{a}^n - \mathbf{g}^n)$, $\phi$, $\theta$
- **Length:** 20 min

#### 2.2 `six-position-calibration` — Six-position accelerometer calibration
- **Objective:** Calibrate accelerometer bias and scale by placing the sensor with each axis up and down, extend the method to misalignment with more orientations, say which parameters each procedure can and cannot identify, and quantify the residual error.
- **Concepts:** six-position procedure; solving for bias and scale per axis when the axes are aligned with a levelled fixture; the 9-parameter model (3 bias, 3 scale, 3 non-orthogonality) from many unknown static orientations with the magnitude of gravity as the only constraint, needing at least nine well-spread orientations; why magnitude cannot see a rotation of the whole sensor triad; the full 12-parameter model (3 bias and a 3-by-3 matrix) when the orientations are known from a levelled fixture; settling time and averaging; checking with orientations not used in the fit.
- **Prerequisites:** `accelerometer-model`, `estimating-calibration-parameters`
- **Practice:** new problem idea: `six-position-accel-calib` (per-axis bias and scale from six averaged static readings)
- **Labs:** `sim-imu-six-position`: the learner places a simulated IMU in six (or more) orientations on a levelled table, records each, runs the fit and sees the residual gravity-magnitude error before and after.
- **Notation:** $b_i = \tfrac{1}{2}(f_i^{+} + f_i^{-})$, $s_i = \tfrac{1}{2g}(f_i^{+} - f_i^{-})$, $\|\mathbf{M}^{-1}(\tilde{\mathbf{f}} - \mathbf{b})\| = g$ (unchanged when $\mathbf{M}$ becomes $\mathbf{M}\mathbf{Q}$ for any rotation $\mathbf{Q}$)
- **Length:** 30 min

#### 2.3 `gyroscope-bias-and-scale` — Gyroscope bias and scale
- **Objective:** Estimate gyro bias from a still period and detect when the sensor is actually still. Estimate scale factor from known rotations, and explain why gyro bias dominates attitude drift.
- **Concepts:** turn-on bias; estimating bias by averaging a still window; detecting stillness from accelerometer and gyro variance; scale factor from a known total rotation; integrating rate into angle; drift growth from bias and from noise.
- **Prerequisites:** `noise-and-allan-variance`, `accelerometer-model`
- **Practice:** new problem idea: `gyro-bias-from-still` (detect still windows by variance threshold and average the gyro over them); new problem idea: `gyro-scale-from-turns` (scale factor from integrated rates over known full turns)
- **Labs:** `sim-gyro-still-bias`: a drone sits on the ground, then is turned by hand through measured angles; the learner picks the still window, estimates the bias and watches the integrated heading stop drifting.
- **Notation:** $\hat{\mathbf{b}}_g = \frac{1}{N}\sum_k \tilde{\boldsymbol{\omega}}_k$, $\Delta\psi = \int \omega_z\,dt$
- **Length:** 25 min

#### 2.4 `temperature-and-drift` — Temperature dependence and long-term drift
- **Objective:** Model how bias and scale change with temperature, fit a compensation curve from a warm-up recording, and decide when to estimate bias online instead.
- **Concepts:** thermal bias drift; warm-up; polynomial temperature models; thermal hysteresis; ageing; when offline compensation is enough and when the estimator must track bias online.
- **Prerequisites:** `gyroscope-bias-and-scale`, `machine-learning-fundamentals/basis-functions`
- **Practice:** new problem idea: `thermal-bias-fit` (fit a low-order polynomial of bias against temperature and apply it)
- **Labs:** `sim-imu-thermal-drift`: an IMU heats up inside an enclosure while the learner watches bias wander; they fit a compensation curve and compare compensated and raw heading over the warm-up.
- **Notation:** $b(T) = c_0 + c_1(T - T_0) + c_2(T - T_0)^2$
- **Length:** 20 min

#### 2.5 `magnetometer-hard-and-soft-iron` — Magnetometer hard- and soft-iron calibration
- **Objective:** Explain how nearby magnets and ferrous material distort magnetometer readings into an offset ellipsoid, and recover the correction by fitting an ellipsoid to readings taken while rotating the sensor.
- **Concepts:** the Earth's field as a constant vector; hard-iron offsets; soft-iron distortion as a matrix; readings on an ellipsoid; algebraic ellipsoid fitting; mapping the ellipsoid back to a sphere; why the ellipsoid fixes the correction only up to a rotation, and why choosing the symmetric matrix is a convention rather than a measurement (the leftover rotation is resolved in `magnetometer-in-the-field`); coverage of orientations; field strength as a check.
- **Prerequisites:** `estimating-calibration-parameters`, `mathematics-for-machine-learning/quadratic-forms`, `mathematics-for-machine-learning/spectral-theorem`
- **Practice:** new problem idea: `ellipsoid-fit-hard-soft-iron` (fit an offset and the symmetric correction matrix to 3-D points so corrected points lie near a sphere)
- **Labs:** `sim-magnetometer-ellipsoid`: the learner rotates a drone carrying a magnetometer and watches raw readings trace an off-centre ellipsoid; after the fit, the corrected points collapse onto a sphere, with residual radius error shown before and after.
- **Notation:** $\tilde{\mathbf{m}} = \mathbf{A}\mathbf{m} + \mathbf{h}$, $\mathbf{m} = \mathbf{A}^{-1}(\tilde{\mathbf{m}} - \mathbf{h})$, $(\tilde{\mathbf{m}} - \mathbf{h})^\top(\mathbf{A}\mathbf{A}^\top)^{-1}(\tilde{\mathbf{m}} - \mathbf{h}) = \|\mathbf{m}\|^2$ (only $\mathbf{A}\mathbf{A}^\top$ is observable)
- **Length:** 30 min

#### 2.6 `magnetometer-in-the-field` — Heading from a magnetometer in practice
- **Objective:** Compute tilt-compensated heading, correct for declination, align the magnetometer frame with the IMU frame, and detect local disturbances that make heading untrustworthy.
- **Concepts:** tilt-compensated heading; magnetic declination and inclination; magnetometer-to-IMU alignment as the rotation the ellipsoid fit left undetermined, found by requiring a constant angle between the field and gravity over many orientations; motor and power-cable interference; disturbance detection from field magnitude and dip angle; when to stop trusting the compass.
- **Prerequisites:** `magnetometer-hard-and-soft-iron`, `accelerometer-model`
- **Practice:** new problem idea: `tilt-compensated-heading` (heading from calibrated magnetometer and accelerometer readings plus declination)
- **Labs:** `sim-mag-imu-alignment`: a drone flies past a steel structure and spins its motors up; the learner watches heading error grow, then adds magnitude and dip checks that flag the disturbance.
- **Scope:** disturbances are steel structures, motors and wiring met in normal use; the checks decide when to stop trusting the compass.
- **Notation:** $\psi_m$, $\delta$ (declination), $I$ (inclination)
- **Length:** 25 min

---

## Module 3: Altitude and global position

Module slug: `altitude-and-position`. Goal: use barometers and GNSS receivers knowing where their errors come from.

**Readings:**
- Misra and Enge (2006), *Global Positioning System: Signals, Measurements, and Performance*, 2nd edition, Ganga-Jamuna Press. Core. Pseudoranges, error sources and dilution of precision from first principles.
- Kaplan and Hegarty, editors (2017), *Understanding GPS/GNSS: Principles and Applications*, 3rd edition, Artech House. Core. A broad reference covering modern constellations and receivers.
- NOAA, NASA and USAF (1976), *U.S. Standard Atmosphere, 1976*. Intro. The atmosphere model behind pressure-to-altitude conversion.

#### 3.1 `barometric-altitude` — Barometric altitude
- **Objective:** Convert pressure to altitude with a standard-atmosphere model, explain why barometric altitude drifts with weather and temperature, and calibrate a reference pressure before a run.
- **Concepts:** pressure and the standard atmosphere; pressure-to-altitude conversion; reference pressure and zeroing on the ground; weather drift; temperature effects; propeller wash and enclosure effects; noise versus resolution.
- **Prerequisites:** `measurement-models`, `mathematics-for-machine-learning/exp-log-and-sigmoid`
- **Practice:** new problem idea: `pressure-to-altitude` (altitude from pressure and a reference pressure using the standard-atmosphere formula)
- **Labs:** `sim-barometer-altitude`: a drone climbs and hovers while weather pressure drifts and rotor wash changes; the learner sets the reference pressure and compares barometric altitude with ground truth.
- **Notation:** $p$, $p_0$, $h = \frac{T_0}{L}\left(1 - (p/p_0)^{R_{\text{air}}L/g}\right)$, $R_{\text{air}}$ (specific gas constant of dry air, about 287 J/(kg K)), $L$ (temperature lapse rate)
- **Length:** 20 min

#### 3.2 `gnss-fundamentals` — How GNSS positioning works
- **Objective:** Explain positioning from pseudoranges, solve a small position-and-clock problem by least squares, and relate satellite geometry to accuracy through dilution of precision.
- **Concepts:** satellites, signals and pseudoranges; receiver clock bias as an unknown; trilateration by iterative least squares; Earth-centred and local frames; dilution of precision; multiple constellations.
- **Prerequisites:** `estimating-calibration-parameters`, `robotics-foundations/rigid-body-transforms`
- **Practice:** new problem idea: `gnss-dop` (geometric, position and horizontal DOP from satellite unit vectors); new problem idea: `pseudorange-fix` (iterative least-squares position and clock bias from pseudoranges)
- **Labs:** `sim-gnss-constellation`: a 3-D globe with satellites in orbit above a receiver; the learner hides satellites behind buildings and watches the position solution and its error ellipsoid stretch as geometry worsens.
- **Notation:** $\rho_i = \|\mathbf{p}_i - \mathbf{p}\| + c\,\delta t + \varepsilon_i$, GDOP, HDOP
- **Length:** 30 min

#### 3.3 `gnss-errors-and-quality` — GNSS error sources and fix quality
- **Objective:** Identify the main GNSS error sources, read fix-quality indicators a receiver reports, and explain in outline how differential and carrier-phase methods reach centimetres.
- **Concepts:** satellite clock and orbit errors; ionospheric and tropospheric delay; multipath and urban canyons; signal strength; fix types and reported accuracy; differential corrections and RTK in outline; integrity and why reported accuracy can be optimistic.
- **Prerequisites:** `gnss-fundamentals`
- **Practice:** new problem idea: `gnss-fix-filter` (reject fixes by fix type, satellite count, DOP and reported accuracy thresholds)
- **Labs:** `sim-gnss-multipath`: a rover drives down a street of tall buildings; reflected paths are drawn as rays, and the learner sees position jumps appear and the receiver's reported accuracy fail to cover the true error.
- **Scope:** natural error sources only. Deliberate interference is out of scope here and is covered, as detection and fallback only, in `safety-critical-autonomy/gnss-interference-detection`.
- **Notation:** $C/N_0$, $\sigma_{\text{h}}$ (reported horizontal accuracy)
- **Length:** 25 min

#### 3.4 `lever-arms-and-antenna-offsets` — Lever arms and antenna offsets
- **Objective:** Measure and apply the offset between a GNSS antenna or other sensor and the body frame, and show how an unmodelled lever arm couples rotation into position error.
- **Concepts:** body frame and sensor frames; lever arm vector; position and velocity corrections for rotation; measuring offsets on hardware; estimating a lever arm from motion; sign and frame conventions.
- **Prerequisites:** `gnss-fundamentals`, `robotics-foundations/rigid-body-transforms`
- **Practice:** new problem idea: `lever-arm-correction` (body-frame position from antenna position, attitude and lever arm)
- **Labs:** `sim-gnss-lever-arm`: a vehicle with a mast-mounted antenna turns tight circles; the learner edits the assumed lever arm and watches the corrected track tighten onto ground truth.
- **Notation:** $\mathbf{p}_{\text{ant}} = \mathbf{p}_b + {}^{n}\mathbf{R}_{b}\,\boldsymbol{\ell}^b$, $\mathbf{v}_{\text{ant}} = \mathbf{v}_b + {}^{n}\mathbf{R}_{b}(\boldsymbol{\omega}^b \times \boldsymbol{\ell}^b)$
- **Length:** 20 min

---

## Module 4: Cameras

Module slug: `cameras`. Goal: calibrate single cameras and multi-camera rigs well enough for measurement.

**Readings:**
- Zhang (2000), "A flexible new technique for camera calibration", *IEEE Transactions on Pattern Analysis and Machine Intelligence*. Core. The planar-target method behind most checkerboard calibration tools.
- Hartley and Zisserman (2004), *Multiple View Geometry in Computer Vision*, 2nd edition, Cambridge University Press, the chapters on camera models and on epipolar geometry. Core. The standard reference for projective camera geometry.
- Szeliski (2022), *Computer Vision: Algorithms and Applications*, 2nd edition, Springer; free PDF from the author. Core. The image-formation and calibration material, with a practical bent.
- Brown (1966), "Decentering distortion of lenses", *Photogrammetric Engineering*. Advanced. The origin of the radial-plus-tangential distortion model still in common use.

#### 4.1 `pinhole-and-intrinsics` — The pinhole model and camera intrinsics
- **Objective:** Project 3-D points into pixels with the pinhole model, interpret each intrinsic parameter, and relate focal length and sensor size to field of view.
- **Concepts:** camera and image frames; perspective projection; homogeneous coordinates; focal lengths in pixels; principal point; skew; field of view; the camera matrix; back-projection to rays.
- **Prerequisites:** `robotics-foundations/cameras-and-calibration`, `mathematics-for-machine-learning/matrix-multiplication`
- **Practice:** new problem idea: `project-points-pinhole` (project 3-D points to pixels given intrinsics and a pose)
- **Labs:** `sim-pinhole-camera`: a virtual camera in a 3-D room with its view frustum drawn; the learner edits focal length and principal point and sees the rendered image and the projected rays change together.
- **Notation:** $\mathbf{K} = \begin{bmatrix} f_x & s & c_x \\ 0 & f_y & c_y \\ 0 & 0 & 1 \end{bmatrix}$, $\lambda\tilde{\mathbf{u}} = \mathbf{K}[\mathbf{R}\mid\mathbf{t}]\tilde{\mathbf{X}}$
- **Length:** 25 min

#### 4.2 `lens-distortion` — Lens distortion models
- **Objective:** Describe radial and tangential distortion, apply and remove a distortion model, and choose between standard, rational and fisheye models for a given lens.
- **Concepts:** radial (barrel and pincushion) distortion; tangential distortion; polynomial distortion models; undistortion by iteration; fisheye and wide-angle models; why more coefficients are not always better.
- **Prerequisites:** `pinhole-and-intrinsics`
- **Practice:** new problem idea: `undistort-radial` (iteratively undistort normalised points under a two-coefficient radial model)
- **Labs:** `sim-lens-distortion`: the virtual camera looks at a grid wall; the learner swaps lenses and drags distortion coefficients, watching straight lines bend and straighten in the rendered image.
- **Notation:** $r^2 = x^2 + y^2$, $x_d = x(1 + k_1 r^2 + k_2 r^4) + 2p_1xy + p_2(r^2 + 2x^2)$
- **Length:** 25 min

#### 4.3 `checkerboard-calibration` — Checkerboard calibration
- **Objective:** Calibrate intrinsics and distortion from images of a planar target: detect corners, estimate homographies, initialise in closed form and refine by minimising reprojection error.
- **Concepts:** planar targets (checkerboards and marker boards); sub-pixel corner detection; plane-to-image homographies; closed-form intrinsic initialisation; nonlinear refinement of all parameters; reprojection error; per-image pose estimates.
- **Prerequisites:** `lens-distortion`, `estimating-calibration-parameters`, `mathematics-for-machine-learning/computing-the-svd`
- **Practice:** new problem idea: `homography-dlt` (homography from four or more point pairs by the direct linear transform); new problem idea: `reprojection-rmse` (root-mean-square reprojection error for given parameters and correspondences)
- **Labs:** `sim-checkerboard-camera`: the learner holds a virtual checkerboard in front of the simulated camera, captures views, runs the calibration and sees estimated intrinsics converge on the hidden truth, with reprojection errors drawn as arrows before and after.
- **Notation:** $\mathbf{H}$, $e_{\text{reproj}} = \sqrt{\frac{1}{N}\sum\|\mathbf{u}_i - \hat{\mathbf{u}}_i\|^2}$
- **Length:** 35 min

#### 4.4 `calibration-data-quality` — Collecting good calibration data
- **Objective:** Plan target poses that make every parameter observable, recognise a calibration that fits its own images but generalises badly, and use per-parameter uncertainty to decide when to stop collecting.
- **Concepts:** coverage of the image, especially corners; tilt and depth variety; motion blur, focus and exposure; degenerate pose sets; overfitting distortion terms; parameter standard deviations; held-out views.
- **Prerequisites:** `checkerboard-calibration`
- **Practice:** new problem idea: `image-coverage-grid` (fraction of image grid cells containing at least one detected corner)
- **Labs:** `sim-checkerboard-camera` (coverage mode): a heat map of corner coverage builds up on the image as the learner captures views; poor pose sets produce confident but wrong distortion, exposed on held-out views.
- **Notation:** $\sigma_{f_x}$, $\sigma_{c_x}$ (parameter standard deviations)
- **Length:** 25 min

#### 4.5 `stereo-calibration-and-rectification` — Stereo calibration and rectification
- **Objective:** Calibrate the relative pose of two cameras, rectify the pair so that matches lie on the same row, and compute depth from disparity with its error growth.
- **Concepts:** epipolar geometry; essential and fundamental matrices; joint stereo calibration; rectification; disparity and depth; baseline and depth precision; checking rectification quality.
- **Prerequisites:** `calibration-data-quality`, `robotics-foundations/rigid-body-transforms`
- **Practice:** new problem idea: `stereo-depth-from-disparity` (depth and its standard deviation from disparity, focal length and baseline)
- **Labs:** `sim-stereo-rig`: a two-camera rig views a scene with objects at different depths; the learner changes the baseline and calibration error and sees epipolar lines, rectified images and depth error versus range.
- **Notation:** $\mathbf{E} = [\mathbf{t}]_\times\mathbf{R}$, $\mathbf{F} = \mathbf{K}_2^{-\top}\mathbf{E}\mathbf{K}_1^{-1}$, $Z = fB/d$
- **Length:** 30 min

#### 4.6 `multi-camera-rigs` — Multi-camera rigs
- **Objective:** Calibrate rigs of three or more cameras, including cameras with little or no overlap, by chaining or jointly optimising relative poses, and keep the result consistent.
- **Concepts:** camera graphs; chaining pairwise extrinsics and error accumulation; joint bundle-adjustment-style calibration; non-overlapping views and moving the target; consistency checks around loops; storing extrinsics in a transform tree.
- **Prerequisites:** `stereo-calibration-and-rectification`
- **Practice:** new problem idea: `transform-loop-error` (rotation and translation error accumulated around a loop of relative transforms)
- **Labs:** `sim-multi-camera-rig`: a vehicle with a ring of cameras; the learner calibrates pairs and then all cameras jointly, and sees the loop-closure error of the chained estimate versus the joint one.
- **Notation:** ${}^{c_i}\mathbf{T}_{c_j}$
- **Length:** 30 min

---

## Module 5: Extrinsic and kinematic calibration

Module slug: `extrinsics`. Goal: find where every sensor sits relative to every other, and correct the robot's own geometric model.

**Readings:**
- Zhang and Pless (2004), "Extrinsic calibration of a camera and laser range finder (improves camera calibration)", IEEE/RSJ International Conference on Intelligent Robots and Systems (IROS). Core. Plane-based camera-to-range-sensor calibration.
- Furgale, Rehder and Siegwart (2013), "Unified temporal and spatial calibration for multi-sensor systems", IROS. Core. Joint estimation of camera-IMU extrinsics and time offset with continuous-time trajectories.
- Tsai and Lenz (1989), "A new technique for fully autonomous and efficient 3D robotics hand/eye calibration", *IEEE Transactions on Robotics and Automation*. Core. A classic solution to the AX = XB problem.
- Umeyama (1991), "Least-squares estimation of transformation parameters between two point patterns", *IEEE Transactions on Pattern Analysis and Machine Intelligence* 13(4), pp. 376-380. Advanced. Closed-form alignment with the determinant correction that rules out reflections.
- Lynch and Park (2017), *Modern Robotics: Mechanics, Planning, and Control*, Cambridge University Press; free PDF from the authors, chapters 3 and 4. Intro. Rigid-body motions and forward kinematics in the product-of-exponentials form used for kinematic calibration.

#### 5.1 `extrinsic-calibration-problem` — The extrinsic calibration problem
- **Objective:** State extrinsic calibration as estimating a rigid transform between sensor frames, compare target-based, motion-based and targetless approaches, and align two point sets in closed form.
- **Concepts:** sensor frames and the transform tree; target-based calibration; motion-based calibration; targetless (scene-based) calibration; closed-form rigid alignment with the SVD, from centred points; the determinant check that turns a reflection into the best rotation, and when it is needed (noisy or nearly flat point sets); frame and sign conventions; uncertainty in a transform.
- **Prerequisites:** `estimating-calibration-parameters`, `robotics-foundations/rigid-body-transforms`, `mathematics-for-machine-learning/computing-the-svd`
- **Practice:** new problem idea: `rigid-align-svd` (least-squares rotation and translation between matched 3-D point sets, never returning a reflection)
- **Labs:** `sim-extrinsics-frames`: a robot with several sensors and their TF axes drawn; the learner perturbs one sensor's mounting and sees points seen by that sensor drift away from the same points seen by the others.
- **Notation:** ${}^{a}\mathbf{T}_{b}$, $\mathbf{H} = \sum_i (\mathbf{p}_i - \bar{\mathbf{p}})(\mathbf{q}_i - \bar{\mathbf{q}})^\top = \mathbf{U}\boldsymbol{\Sigma}\mathbf{V}^\top$, $\mathbf{R}^* = \mathbf{V}\operatorname{diag}(1, 1, \det(\mathbf{V}\mathbf{U}^\top))\,\mathbf{U}^\top$, $\mathbf{t}^* = \bar{\mathbf{q}} - \mathbf{R}^*\bar{\mathbf{p}}$ (mapping $\mathbf{p}$ to $\mathbf{q}$)
- **Length:** 25 min

#### 5.2 `camera-lidar-extrinsics` — Camera-LiDAR extrinsics
- **Objective:** Calibrate the transform between a camera and a LiDAR from a planar target or scene features, and verify it by projecting the point cloud into the image.
- **Concepts:** LiDAR point clouds; plane fitting; plane-to-plane and point-to-plane constraints; edge and corner targets; projecting points into the image; checking alignment on depth edges; motion distortion of spinning LiDAR.
- **Prerequisites:** `extrinsic-calibration-problem`, `checkerboard-calibration`
- **Practice:** new problem idea: `plane-fit-lidar` (least-squares plane normal and offset from 3-D points)
- **Labs:** `sim-camera-lidar-align`: a ray-cast LiDAR and a camera on a vehicle view a board and a cluttered yard; the learner adjusts and then solves the extrinsics, watching projected points snap onto object edges in the image.
- **Notation:** $\mathbf{n}^\top\mathbf{x} = d$, ${}^{c}\mathbf{T}_{l}$
- **Length:** 30 min

#### 5.3 `camera-imu-extrinsics` — Camera-IMU extrinsics
- **Objective:** Estimate the rotation and translation between a camera and an IMU from a recorded motion in front of a target, and explain which motions make each parameter observable.
- **Concepts:** rotation alignment from angular velocities; full extrinsic estimation in a joint optimisation; continuous-time trajectories in outline; excitation requirements; joint estimation of time offset; checking with gravity and with held-out sequences.
- **Prerequisites:** `extrinsic-calibration-problem`, `gyroscope-bias-and-scale`, `checkerboard-calibration`
- **Practice:** new problem idea: `rotation-from-angular-velocities` (camera-to-IMU rotation aligning two sets of angular-velocity vectors)
- **Labs:** `sim-camera-imu-calib`: the learner waves a camera-IMU unit in front of a target along a path they draw; the sim shows which extrinsic parameters the motion excites and the reprojection and inertial residuals before and after the fit.
- **Notation:** ${}^{c}\mathbf{T}_{i}$, $\boldsymbol{\omega}^c = {}^{c}\mathbf{R}_{i}\,\boldsymbol{\omega}^i$
- **Length:** 30 min

#### 5.4 `hand-eye-calibration` — Hand-eye calibration
- **Objective:** Calibrate the pose of a camera mounted on (or looking at) a robot arm by solving AX = XB from paired arm and camera motions, and choose arm poses that make the solution well conditioned.
- **Concepts:** eye-in-hand and eye-to-hand set-ups; the AX = XB formulation; separating rotation and translation; closed-form and nonlinear solutions; pose selection and rotation diversity; errors from arm kinematics.
- **Prerequisites:** `extrinsic-calibration-problem`, `robotics-foundations/forward-kinematics`
- **Practice:** new problem idea: `hand-eye-ax-xb` (solve for the hand-eye rotation and translation from paired relative motions)
- **Labs:** `sim-hand-eye-arm`: a simulated 6-joint arm with a wrist camera looks at a target; the learner chooses arm poses, solves AX = XB and sees the predicted target pose overlay converge, with residuals before and after.
- **Notation:** $\mathbf{A}_i\mathbf{X} = \mathbf{X}\mathbf{B}_i$, ${}^{e}\mathbf{T}_{c}$
- **Length:** 30 min

#### 5.5 `robot-kinematic-calibration` — Robot kinematic calibration
- **Objective:** Identify errors in a robot arm's kinematic parameters from measured end-effector poses, and show the improvement in absolute accuracy compared with repeatability.
- **Concepts:** repeatability versus absolute accuracy; geometric parameter errors (link lengths, joint offsets, axis misalignment); measurement with an external tracker or a camera; the identification Jacobian; identifiable parameter sets; joint encoder offsets; non-geometric errors in outline.
- **Prerequisites:** `hand-eye-calibration`, `robotics-foundations/forward-kinematics`, `mathematics-for-machine-learning/pseudoinverse`
- **Practice:** new problem idea: `joint-offset-identification` (joint zero offsets for a planar arm from measured tip positions by least squares)
- **Labs:** `sim-arm-kinematic-calib`: an arm with hidden link-length and joint-offset errors reaches a grid of targets; the learner measures tip positions with a virtual tracker, identifies the parameters and sees the tip-error map shrink.
- **Notation:** $\Delta\mathbf{x} = \mathbf{J}_{\text{id}}\,\Delta\boldsymbol{\phi}$
- **Length:** 30 min

#### 5.6 `wheel-odometry-calibration` — Calibrating wheel odometry
- **Objective:** Estimate effective wheel radii and track width of a differential-drive robot from driven test patterns, and see how small errors become large heading drift.
- **Concepts:** systematic and non-systematic odometry errors; wheel radius and track width; square and circle test patterns; estimating parameters from start and end poses; slip and surface effects.
- **Prerequisites:** `estimating-calibration-parameters`, `robotics-foundations/mobile-robot-kinematics`
- **Practice:** new problem idea: `odometry-calibration` (track width and wheel-radius ratio from encoder counts and measured turns)
- **Labs:** `sim-diff-drive-odometry-calib`: a differential-drive robot drives squares clockwise and anticlockwise on a floor; the learner fits wheel and track parameters and sees the odometry path close on itself.
- **Notation:** $r_L$, $r_R$, $b$ (track width)
- **Length:** 25 min

---

## Module 6: Time and validation

Module slug: `time-and-validation`. Goal: put every measurement on the same clock and prove that a calibration is good.

**Readings:**
- Mills, Martin, Burbank and Kasch (2010), "Network Time Protocol Version 4: Protocol and Algorithms Specification", IETF RFC 5905. Core. The offset and delay calculation behind software time sync.
- IEEE (2019), *IEEE 1588-2019, Standard for a Precision Clock Synchronization Protocol for Networked Measurement and Control Systems*. Advanced. The precision time protocol used for hardware-timestamped sensor networks (publisher's page; paid standard).
- Li and Mourikis (2014), "Online temporal calibration for camera–IMU systems: theory and algorithms", *International Journal of Robotics Research*. Advanced. Estimating a time offset online, with an observability analysis.

#### 6.1 `clocks-and-timestamps` — Clocks and timestamps
- **Objective:** Explain where a sensor timestamp comes from, how clock offset, drift and jitter corrupt it, and why a few milliseconds matter for a fast-moving robot.
- **Concepts:** sensor clocks and host clocks; timestamping at capture versus arrival; transport latency and buffering; clock offset, drift and jitter; rolling shutter and exposure mid-point; the error a time offset causes at a given speed.
- **Prerequisites:** `why-calibrate`
- **Practice:** new problem idea: `timing-error-to-position` (position and angle error from a time offset at given linear and angular speeds)
- **Labs:** `sim-sensor-timeline`: a robot turns quickly while camera, IMU and LiDAR stamps are drawn on a shared timeline below the scene; the learner adds offsets and jitter and sees LiDAR points smear and camera overlays lag.
- **Notation:** $t_{\text{host}} = t_{\text{sensor}} + \delta + \epsilon\,t$
- **Length:** 20 min

#### 6.2 `time-synchronisation-protocols` — Synchronising clocks
- **Objective:** Compare software time synchronisation, precision time protocol, pulse-per-second signals and hardware triggering, and compute offset and round-trip delay from an exchange of timestamps.
- **Concepts:** two-way time transfer; offset and delay estimation; asymmetric paths; network and hardware timestamping; GNSS pulse-per-second; hardware triggers and synchronised capture; monitoring sync health.
- **Prerequisites:** `clocks-and-timestamps`
- **Practice:** new problem idea: `clock-offset-two-way` (offset and round-trip delay from four exchange timestamps)
- **Labs:** `sim-clock-sync`: several sensor boxes on a robot with drifting clocks exchange sync messages drawn as packets; the learner chooses a scheme and link asymmetry and watches residual offsets settle or not.
- **Notation:** $\theta = \tfrac{1}{2}\big((t_2 - t_1) + (t_3 - t_4)\big)$, $\delta = (t_4 - t_1) - (t_3 - t_2)$
- **Length:** 25 min

#### 6.3 `estimating-time-offsets` — Estimating time offsets from data
- **Objective:** Estimate the time offset between two sensors from the data itself, by cross-correlating motion signals or by including the offset in a calibration optimisation.
- **Concepts:** cross-correlation of angular rates; sub-sample peak interpolation; including time offset as a calibration parameter; observability needs fast motion; drift between sensors; validating the offset on another sequence.
- **Prerequisites:** `time-synchronisation-protocols`, `camera-imu-extrinsics`
- **Practice:** new problem idea: `cross-correlation-lag` (lag, with parabolic sub-sample refinement, maximising cross-correlation of two signals)
- **Labs:** `sim-time-offset-estimator`: a camera and an IMU with a hidden offset record the same shaking motion; the learner runs the estimator, sees the correlation peak, and compares residuals before and after shifting the stream.
- **Notation:** $\hat{\delta} = \arg\max_\delta \sum_t a(t)\,b(t + \delta)$
- **Length:** 25 min

#### 6.4 `validating-a-calibration` — Validating a calibration
- **Objective:** Decide whether a calibration is good enough using held-out data, residual analysis, cross-sensor consistency and task-level checks, and write down the evidence.
- **Concepts:** held-out sequences; residual statistics and whiteness; bias in residuals; consistency of estimated uncertainty; cross-checks between independent sensors; task-level metrics (map sharpness, reprojection on new scenes); acceptance criteria; calibration reports.
- **Prerequisites:** `estimating-time-offsets`, `camera-lidar-extrinsics`, `mathematics-for-machine-learning/hypothesis-testing`
- **Practice:** new problem idea: `residual-whiteness` (normalised autocorrelation of residuals and a pass flag against a bound); new problem idea: `nees-consistency` (average normalised estimation error squared over trials, compared with chi-square bounds)
- **Labs:** `sim-calibration-validation`: the learner runs a calibrated rig over a held-out route; residual histograms, autocorrelation and map-sharpness views reveal which calibrations pass and which only fit their own data.
- **Notation:** $\epsilon = \mathbf{e}^\top\boldsymbol{\Sigma}^{-1}\mathbf{e}$, $\chi^2_{n}$
- **Length:** 30 min

#### 6.5 `calibration-in-operation` — Calibration over a robot's life, and a capstone
- **Objective:** Detect when a calibration has drifted in service, decide between online estimation and scheduled recalibration, and calibrate a complete simulated sensor rig end to end.
- **Concepts:** online calibration and its risks; drift detection from residual monitoring; mechanical shocks and remounts; versioning calibration files with the hardware; calibration records and traceability; the full calibration workflow.
- **Prerequisites:** `validating-a-calibration`, `magnetometer-in-the-field`, `gnss-errors-and-quality`, `lever-arms-and-antenna-offsets`, `stereo-calibration-and-rectification`
- **Practice:** new problem idea: `cusum-drift-alarm` (one-sided cumulative-sum alarm on a residual stream, returning the first alarm index)
- **Labs:** `sim-full-rig-calibration`: capstone; a delivery robot with an IMU, magnetometer, GNSS, stereo pair and LiDAR arrives uncalibrated, then takes a knock mid-mission; the learner calibrates everything, sets a drift monitor and must pass the hidden acceptance tests.
- **Notation:** none new
- **Length:** 60 min

<!-- prettier-ignore-end -->
