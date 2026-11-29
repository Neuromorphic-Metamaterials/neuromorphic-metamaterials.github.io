# Training code for the interactive fields

Not needed to run the site. Kept so the models can be retrained or replaced.

## fluid-kan
Learned stencil for the fluid field: a KAN [12, 24, 2] that reads 12 local features of each cell's
3x3 neighbourhood (u, v and their first and second differences) and outputs the velocity change for
one momentum step (advection plus viscosity). The pressure projection stays numerical.

    python3 gen2.py base            # data from the reference solver (solver.py), active cells favoured
    python3 train2.py f_base.npz - 8
    python3 eval4.py                # long-run energy and correlation with the solver
    python3 export.py kan2.pkl      # writes fluid_kan.json; paste it over FLUID_KAN in js/fields.js

Numbers at release: one-step error about 11% on active cells, 24% on a whole flow state;
correlation with the solver 0.99 after 30 free steps, 0.75 after 100. A light smoothing of each
update (ALPHA) and a small drag (DRAG) keep long stirred runs stable.

## digits
The reader for the laser digits field: a 64-96-10 perceptron on 8x8 images, trained on the
scikit-learn digits, stroke-style font digits and synthetic mouse-drawn digits.

    python3 train3.py               # writes digits_w2.json; paste it over DIGIT_W in js/fields.js
    python3 indep.py digits_w2.json # accuracy on unseen digit styles
