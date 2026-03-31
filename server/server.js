const express = require('express');
const cors = require('cors');
const math = require('mathjs');

const app = express();
app.use(cors());
app.use(express.json());

// --- Helper: Routh-Hurwitz Logic ---
const analyzeStability = (coeffs) => {
    const n = coeffs.length - 1;
    const numRows = n + 1;
    const numCols = Math.ceil(numRows / 2);
    let table = Array.from({ length: numRows }, () => Array(numCols).fill(0));

    for (let i = 0; i <= n; i++) {
        const row = i % 2;
        const col = Math.floor(i / 2);
        table[row][col] = coeffs[i];
    }

    for (let i = 2; i < numRows; i++) {
        for (let j = 0; j < numCols - 1; j++) {
            const a = table[i - 1][0];
            if (a === 0) table[i - 1][0] = 0.0001; 
            table[i][j] = (table[i-1][0] * table[i-2][j+1] - table[i-2][0] * table[i-1][j+1]) / table[i-1][0];
        }
    }

    const signChanges = table.slice(0, -1).reduce((acc, row, i) => 
        (row[0] * table[i+1][0] < 0) ? acc + 1 : acc, 0);

    return { isStable: signChanges === 0, table };
};

// --- Helper: Root Locus Logic ---
const calculateLocus = (num, den) => {
    const points = [];
    const gains = [0, 0.1, 0.5, 1, 2, 5, 10, 20, 50, 100]; 

    gains.forEach(K => {
        try {
            let denCoeffs = den.map(Number);
            let numCoeffs = num.map(Number);

            // Pad numerator with zeros to match denominator length
            while (numCoeffs.length < denCoeffs.length) {
                numCoeffs.unshift(0);
            }

            // Characteristic equation: D + K*N = 0
            let charEq = denCoeffs.map((d, i) => d + (K * numCoeffs[i]));
            
            // Convert to string format for math.js polynomial solving
            // For [1, 3, 3, 4], represent as "1*x^3 + 3*x^2 + 3*x + 4"
            let polyStr = charEq
                .map((coeff, i) => {
                    const power = charEq.length - 1 - i;
                    if (coeff === 0) return '';
                    if (power === 0) return `${coeff}`;
                    if (power === 1) return `${coeff}*x`;
                    return `${coeff}*x^${power}`;
                })
                .filter(s => s !== '')
                .join(' + ')
                .replace(/\+ -/g, '- ');

            // Use math.simplify and then evaluate roots
            let polyExpr = math.parse(polyStr);

            // Try to solve symbolically for common cases
            let rts = [];
            
            // For quadratic: ax^2 + bx + c
            if (charEq.length === 3) {
                const [a, b, c] = charEq;
                const discriminant = b * b - 4 * a * c;
                rts.push((-b + Math.sqrt(discriminant)) / (2 * a));
                rts.push((-b - Math.sqrt(discriminant)) / (2 * a));
            } 
            // For cubic and higher, use numerical approximation
            else {
                // Using Durand-Kerner method for polynomial roots
                rts = allRoots(charEq);
            }

            rts.forEach(r => {
                let real, imag;

                if (typeof r === 'object' && (r.re !== undefined || r.im !== undefined)) {
                    real = Number(r.re) || 0;
                    imag = Number(r.im) || 0;
                } else if (typeof r === 'number') {
                    real = r;
                    imag = 0;
                } else {
                    return;
                }

                if (isNaN(real) || isNaN(imag)) return;

                points.push({
                    re: parseFloat(real.toFixed(4)),
                    im: parseFloat(imag.toFixed(4)),
                    k: K
                });
            });
        } catch (e) {
            console.error(`Error at K=${K}:`, e.message);
        }
    });

    return points;
};

// Durand-Kerner method for finding all roots of a polynomial
function allRoots(coefficients) {
    const n = coefficients.length - 1;
    let roots = [];
    
    // Initial guess: evenly spaced on unit circle
    for (let i = 0; i < n; i++) {
        const angle = (2 * Math.PI * i) / n;
        roots.push({
            re: Math.cos(angle),
            im: Math.sin(angle)
        });
    }

    // Refine roots using Durand-Kerner iteration
    for (let iter = 0; iter < 100; iter++) {
        for (let i = 0; i < n; i++) {
            // Evaluate polynomial at root i
            let num = evaluatePoly(coefficients, roots[i]);
            let denom = { re: 1, im: 0 };
            
            for (let j = 0; j < n; j++) {
                if (i !== j) {
                    let diff = {
                        re: roots[i].re - roots[j].re,
                        im: roots[i].im - roots[j].im
                    };
                    denom = complexMult(denom, diff);
                }
            }
            
            let correction = complexDiv(num, denom);
            roots[i] = {
                re: roots[i].re - correction.re,
                im: roots[i].im - correction.im
            };
        }
    }
    
    return roots;
}

function evaluatePoly(coeffs, z) {
    let result = { re: 0, im: 0 };
    for (let i = 0; i < coeffs.length; i++) {
        let power = coeffs.length - 1 - i;
        let zPower = complexPower(z, power);
        let term = {
            re: coeffs[i] * zPower.re,
            im: coeffs[i] * zPower.im
        };
        result = {
            re: result.re + term.re,
            im: result.im + term.im
        };
    }
    return result;
}

function complexPower(z, n) {
    if (n === 0) return { re: 1, im: 0 };
    if (n === 1) return z;
    
    let result = { re: 1, im: 0 };
    for (let i = 0; i < n; i++) {
        result = complexMult(result, z);
    }
    return result;
}

function complexMult(a, b) {
    return {
        re: a.re * b.re - a.im * b.im,
        im: a.re * b.im + a.im * b.re
    };
}

function complexDiv(a, b) {
    const denom = b.re * b.re + b.im * b.im;
    return {
        re: (a.re * b.re + a.im * b.im) / denom,
        im: (a.im * b.re - a.re * b.im) / denom
    };
}


app.post('/api/analyze', (req, res) => {
    const { num, den } = req.body;
    const stability = analyzeStability(den);
    const locus = calculateLocus(num, den);
    res.json({ stability, locus });
});

app.listen(5000, () => console.log('Server running on port 5000'));
