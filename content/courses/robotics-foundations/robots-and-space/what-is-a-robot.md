---
slug: what-is-a-robot
title: "What a robot is made of"
summary: "Break a robot into sensors, actuators, compute and software joined in a sense-plan-act loop, count its degrees of freedom and compare the main robot types."
estimated_minutes: 15
prerequisites: [mathematics-for-machine-learning/affine-maps]
notation: [rf-degrees-of-freedom]
---

A plant nursery wants a machine that waters seedling trays overnight. A timer that opens a valve every six hours is automation, but it does the same thing whether the soil is dry or flooded. Now give the machine a moisture probe and a camera, wheels to drive between benches and an arm to aim the nozzle. It looks at each tray, decides which ones need water, moves there and pours. That second machine is a robot.

A working definition that is good enough for this course: a robot is a physical system that senses its surroundings, computes a decision from what it sensed, and acts to change the world, over and over. Each of those words matters. "Physical" separates it from a software bot. "Senses" separates it from a timer. "Over and over" means the result of one action shows up in the next measurement, so mistakes can be noticed and corrected.

## The four kinds of parts

**Sensors** turn physical quantities into numbers. It helps to split them by what they look at. *Proprioceptive* sensors measure the robot itself: joint encoders report the angle of each joint, an inertial measurement unit reports acceleration and rate of turn, and a current sensor hints at how hard a motor is working. *Exteroceptive* sensors measure the outside world: cameras, depth sensors, laser range finders (lidar), contact switches and the nursery's moisture probe.

**Actuators** turn numbers back into physics. Most small robots use electric motors, usually with gears that trade speed for torque. Larger machines may use hydraulics, and soft grippers often use compressed air. A *servo* is a motor packaged with its own position sensor and controller, so you can ask it for an angle instead of a voltage. Low-cost robot arms, including the one this course builds later, are mostly chains of servos.

**Compute** is usually layered. A microcontroller sits close to the motors and runs a small, strictly timed loop, often hundreds or thousands of times per second. A larger onboard computer, sometimes with a graphics processor, handles images, maps and learned models at a much slower rate. Some work, such as training a model, happens off the robot entirely.

**Software** joins the other three. It reads the sensors, keeps an estimate of what is going on, chooses what to do and sends commands. In most projects it is split into separate programs that pass messages to each other, so that a slow vision model cannot freeze the motor controller.

```check
question: 'The nursery robot reads the angle of each wheel from an encoder and reads the dryness of the soil from a probe. Which statement is right?'
choices:
  - 'Both sensors are proprioceptive, because both are mounted on the robot.'
  - 'The encoder is proprioceptive and the probe is exteroceptive.'
  - 'The encoder is exteroceptive and the probe is proprioceptive.'
  - 'The encoder is an actuator, because it is attached to a wheel.'
answer: 1
explanation: 'The split is about what is measured, not where the sensor is mounted. The encoder measures the robot''s own wheel, and the probe measures the soil, which is part of the outside world. An encoder produces a measurement and moves nothing, so it is not an actuator.'
```

## The sense-plan-act loop

The classical way to organise a robot's software is a loop with three stages.

1. **Sense (perception).** Turn raw signals into a description of the situation: "tray 12 is 0.8 m ahead and its soil is dry".
2. **Plan.** Decide what to do about it: a route to the tray that avoids the bench legs, then a pouring motion.
3. **Act (control).** Drive the motors so that the real motion follows the planned one, correcting for bumps, friction and a heavy water tank.

Then start again. The word "loop" hides an important detail: the stages rarely share one clock. A route planner might run once a second, the camera pipeline thirty times a second and a wheel speed controller a thousand times a second, each using the latest output of the slower ones.

Time is a real cost. Suppose the robot drives at 0.5 m/s and it takes 80 milliseconds from the moment the camera captures a frame until the motors respond to it. In that interval the robot travels 0.5 × 0.08 = 0.04 m. It is always acting on a picture of the recent past, here four centimetres stale. A faster computer, a slower robot or software that predicts where things will be by now are the three ways to cope.

The loop is also what lets a robot tolerate imperfection. Commanding the wheels to turn exactly ten times and hoping for the best is *open-loop* control; wheel slip will leave the robot somewhere unexpected. Measuring the distance to the tray and adjusting until it is right is *closed-loop* control. Module 3 is largely about doing this well.

```check
question: 'A delivery robot moves at 1.2 m/s. Its whole pipeline, from image capture to motor response, takes 150 ms. How far does it travel in that time?'
choices:
  - '0.18 m'
  - '1.8 m'
  - '0.018 m'
  - '8 m'
answer: 0
explanation: 'Distance is speed times time, and 150 ms is 0.15 s, so the robot travels 1.2 × 0.15 = 0.18 m. The values 1.8 and 0.018 are off by a factor of ten in the unit conversion, and 8 comes from dividing 1.2 by 0.15.'
```

## Degrees of freedom

The **degrees of freedom** (DoF) of a system are the number of independent numbers needed to pin down its configuration.

- A door on a hinge has 1 DoF: its opening angle.
- A puck sliding on a table has 3 DoF: two numbers for position and one for heading.
- A solid object floating freely in space has 6 DoF: three for position and three for orientation.

For a robot arm bolted to a table, with no closed loops in its structure, you can count joints: each revolute (rotating) or prismatic (sliding) joint adds one. An arm needs at least 6 DoF to place its hand at an arbitrary position and orientation within reach. With 7 or more it is *redundant*: it can move its elbow while the hand stays still, which helps it get around obstacles. A gripper's open and close motion is usually counted separately, so a "6-DoF arm with gripper" has seven motors.

Counting motors is not the same as counting freedom to move. A car has 3 DoF on flat ground (position and heading) but only two controls, speed and steering, so it cannot slide sideways into a parking space and has to manoeuvre. A quadrotor drone has 6 DoF and four motors, so it must tilt in order to accelerate sideways. Such systems are called *underactuated* or constrained, depending on the cause, and they need planners that respect those limits.

```check
question: 'A robot on a fixed base has a sliding lift followed by three rotating joints in series, plus a gripper that only opens and closes. How many degrees of freedom does the arm have, not counting the gripper?'
choices:
  - '3'
  - '4'
  - '5'
  - '6'
answer: 1
explanation: 'In an open chain each prismatic or revolute joint contributes one: one for the lift and three for the rotating joints, giving 4. Leaving out the lift gives 3, counting the gripper gives 5, and 6 would need two more joints. With only 4 DoF this arm cannot reach every combination of position and orientation.'
```

## A short field guide

- **Manipulators** are arms, usually fixed in place. They pick, place, weld and assemble. Their strength is repeatable precision in a known workspace.
- **Mobile robots** move around on wheels or tracks: warehouse carts, floor cleaners, the nursery waterer. Their central questions are "where am I?" and "how do I get there?".
- **Legged robots** can cross stairs and rubble, but must keep their balance while doing it, which makes control much harder than on wheels.
- **Drones** fly. Weight and battery life limit everything they carry, including compute.
- **Humanoids** combine legs, a torso and two arms, often with dozens of joints. The appeal is that homes and factories are already shaped for human bodies; the price is complexity and the risk of falling.

Many real machines are hybrids. A mobile manipulator is an arm riding on a wheeled base, and both halves have to be coordinated.

## Classical and learned pipelines

In a **classical** pipeline, engineers write each stage from models of the world: geometry to locate the tray, a search algorithm to find a route, a feedback law to follow it. Each part can be tested and reasoned about, but anything the models leave out, such as a wet leaf draped over the lens, causes trouble.

In a **learned** pipeline, some or all of those stages are replaced by models fitted to data. At one extreme, a single network maps camera images straight to motor commands. This copes with messiness that is hard to describe by hand, but it needs much data and its failures are harder to predict.

Most working robots mix the two: learned perception feeding a classical planner and controller is a common arrangement. To combine them, or to judge a learned policy, you need the shared language underneath both. That language starts with geometry. The affine maps you studied earlier, a matrix plus a shift, are exactly how we will describe where a camera sits on a robot and where a hand is relative to a cup. The next lesson handles the matrix part, rotation, and the one after adds the shift.

## Summary

- A robot senses, decides and acts in a physical loop.
- Its parts are sensors (about itself and about the world), actuators, layered compute and software.
- Delay means a robot always acts on slightly old information.
- Degrees of freedom count the independent numbers in a configuration; a free rigid body has 6.
- Classical and learned methods are usually combined, and both rest on the same geometry.
