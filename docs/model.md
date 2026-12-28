---
title: "The model behind *The Raven Remembered*"
author: "Edward F. Hillenaar"
date: "28 December 2026"
---

This film continues *The Flight of the Raven* ([10.5281/zenodo.25693690](https://doi.org/10.5281/zenodo.25693690)). The first film shows how percepts form from a field. This one shows what they leave, and what forms from that. Time is measured in units of 1/γ, where γ is the diversity of the natural frequencies.

# The idea

Memory is not a store of pictures or of experiences. A percept that is let go leaves a *readiness*: the relations of phase that were held are taken up again more easily. To remember is to form a new percept from inner resonance. Bergson's inverted cone is used to draw this. S is the organism in the present, on the plane P. Each ray is the readiness left by one percept. Every section of the cone cuts all the rays and is in that sense the whole past, more or less contracted.

# Equations

There are 228 areas: 84 for the bird, as in the first film, 48 for sound and 96 for the occasion.

- **Oscillators:** dθᵢ/dt = ωᵢ + *e A*(1 − *a*) sin(ξˢ − θᵢ) + K~c~ *k*(1 − *a*)(1 + *b q*²) *q* sin(ψ + ξ_g − θᵢ) + *e*(1 − *a*) |H_g| sin(arg H_g − θᵢ) + noise
- **Exhaustion:** d*a*/dt = *q*²(1 − *a*)/T₁ − *a*/T₂
- **Answer of the past:** H = *u* Σₘ *p*ₘ (*c*ₘ/|*c*ₘ|) Sₘ, with *p*ₘ = (|*c*ₘ|(1 − *f*ₘ))^ν / (κ + Σₙ (|*c*ₙ|(1 − *f*ₙ))^ν)
- **What a readiness answers to:** *c*ₘ = *w*₁⟨Sₘ, Z⟩ + *w*₂ Lₘ⟨Sₘ₋₁, P⟩ + *w*₃ W⟨Sₘ, Z⟩ over the areas for sound
- **Available coupling:** *k* = *k*₀ + *g* C, where C follows 1 − (1 − A)(1 − M) with a short delay, and M is the mean of |H_g|

The first two lines are those of the first film, with one term added: the pull of the past. Sₘ are the relations of phase held in turn *m*. A readiness answers to likeness with what is going on (*w*₁), to what preceded it (*w*₂), and to the word (*w*₃). *f* is its tiredness after use, and *u* says how far attention to the present lets the past answer.

# What is set and what is computed

*Set in the script:* the eight flights; when the word is heard; when the network is awake, in dreamless sleep or dreaming (level of coupling, noise and attention); all constants.

*Computed:* every phase, percept and readiness; which readinesses answer; the flight that the word evokes; the order of its percepts; what is dreamed; the posture of the bird; the number of rays and so the width of the cone.

*Drawn:* the cone itself, the height at which the bird flies in it (this follows the attention that was set), feathers, light, sky, particles and camera. The passage from one percept to the next is drawn smoothly. That it is lived as smooth is a hypothesis and not a result.

# Results

The run in the film (R, seed 42). A percept is counted when *q* has risen above 0.75 and fallen below 0.35.

| Condition | First flight | The word evokes | Dreamless sleep | Dream | First flight again |
|:--|--:|:--|--:|:--|--:|
| Word heard during flight A | 11 | A, 9 percepts in order | 0 | B, C, D | 13 |
| Word heard during flight C | 11 | C, 9 percepts in order | 0 | A, B | 13 |
| No past | 11 | nothing | 0 | nothing recognisable | 11 |
| Readinesses do not tire | 12 | A, but it stays at one posture | 0 | A | 13 |

The runs were repeated with 40 random seeds per condition in a second implementation in C (in the supplemental code of the article):

- Word heard during A: flight A was evoked in 40 of 40 runs. Word heard during C: flight C in 30 of 40, and nothing in the other 10. The word never evoked another flight. It evoked the flight from the moment at which it had been heard, and not from its beginning.
- No percept formed in dreamless sleep in any run, although readinesses did answer.
- The first flight was differentiated into more percepts the second time in all 80 runs (12.9 against 11.0 on average). With a past to answer, percepts form sooner; they are not held longer.
- A word that had not been heard before, no word at all, or attention held to the present: nothing was evoked. Without the answer to succession the word evoked a single percept.

Two observations deserve attention. The same word evokes different flights only because of what it was once heard with. And if what has just been held can answer again at once, the past no longer moves on: percept follows percept, but it is nearly the same percept each time. It is this pause of the readiness just left that matters. Tiring through use makes little difference. It is tempting to think of rumination. That is a conjecture; nothing in the model has been compared with patients.

The whole of the readinesses can be compared before and after a percept. After the last percept of the film it is almost what it was (likeness .9997). Compared with the end of the first flight the likeness is .72. In this limited sense the pattern is handed on and does not stay the same. The number depends on the measure and on the scenes.

# Limits

1. All constants were chosen by hand, some of them so that recall would succeed. The model is an existence proof. It contains no neural, behavioural or clinical data and is no evidence that memory works in this way.
2. In the computation the readinesses are written down in a list, one per turn. This is a way of calculating, known as a dense associative memory (Krotov & Hopfield, 2016). A critic may say that it *is* a store. The reply is that what is listed are relations of phase and not experiences, and that the theory places them in the couplings. A version with couplings between pairs of areas was tried first and could not keep so many flights apart.
3. Unlike in the first film, the values used for counting turns enter into the dynamics here, because a readiness is written down when a turn ends.
4. Waking, dreamless sleep and dreaming are set and not explained.
5. Nothing is ever forgotten in this short stretch of life. In people the repertoire is also shaped by forgetting, and it can shrink.
6. The self-loop, by which percepts are taken as *mine*, is not part of the model. The film shows the pattern that is handed on, and not why it is experienced as one's own.
7. *Creative evolution* is taken in the sense of the first chapter of Bergson's book: the person who goes on creating himself. The film says nothing about the evolution of life.
8. That a completed turn *is* an experience is the identity thesis. No simulation can show it.

# References

Bergson, H. (2016). *Matter and memory* (N. M. Paul & W. S. Palmer, Trans.). Zone Books. (Original work published 1896)

Bergson, H. (2023). *Creative evolution* (D. A. Landes, Trans.). Routledge. (Original work published 1907)

Krotov, D., & Hopfield, J. J. (2016). Dense associative memory for pattern recognition. *Advances in Neural Information Processing Systems, 29*.
