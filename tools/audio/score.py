"""The valley at vespers. Original synchronized stems in D minor, 24 bars at 64 BPM."""
from pathlib import Path
import subprocess
import numpy as np
from scipy.signal import butter, sosfilt, fftconvolve
from imageio_ffmpeg import get_ffmpeg_exe

OUT = Path(__file__).resolve().parents[2] / "public" / "audio"
OUT.mkdir(exist_ok=True, parents=True)
RATE = 32000
BEAT = 60 / 64
N = int(96 * BEAT * RATE)
rng = np.random.default_rng(1391)
tau = 2 * np.pi


def noise(n, band):
    filt = butter(2, band, btype='bandpass', fs=RATE, output='sos')
    x = sosfilt(filt, rng.normal(size=n))
    return x / x.std()


def env(t, attack, release):
    a = np.minimum(t / attack, 1)
    b = np.minimum((t[-1] - t) / release, 1)
    return np.sin(a*np.pi/2)**2 * np.sin(b*np.pi/2)**2


def add(track, beat, x, pan):
    i = round(beat * BEAT * RATE) % N
    for c, gain in enumerate([np.sqrt(.5-.5*pan), np.sqrt(.5+.5*pan)]):
        k = min(len(x), N-i)
        track[c, i:i+k] += gain*x[:k]
        if len(x) > k:
            track[c, :len(x)-k] += gain*x[k:]


def voice(track, at, note, beats, level, pan, kind="string"):
    # Slightly different intonation, bow pressure and vibrato for each desk.
    hz = 440*2**((note-69)/12)
    t = np.arange(int((beats*BEAT+1.28)*RATE))/RATE
    singers = 5 if kind == "choir" else 3
    for _ in range(singers):
        f = hz * 2**(rng.normal(0, 5.5)/1200)
        drift = rng.uniform(0, tau)
        phi = tau*f*t + drift + .0016*f*np.sin(3.1*t+drift)
        phi += .00068*f*np.sin(tau*rng.normal(5.1,.28)*t+drift)
        if kind == 'choir':
            # Vowel resonances around the first three formants of a dark "ah".
            x = np.zeros_like(t)
            for h in range(1, min(28, int(3300/f)+1)):
                weight = .45/h + sum(g*np.exp(-((h*f-center)/width)**2)
                    for center,width,g in [(590,128,.42),(1080,146,.21),(2550,230,.068)])
                x += weight * np.sin(h*phi)
        else:
            coeff = [.87,.49,.38,.23,.13,.06,.025] if kind=="horn" else [1,.46,.24,.18,.083,.058,.056,.038]
            x = sum(g*np.sin((i+1)*phi + .23*i*i) for i,g in enumerate(coeff))
        swell = .81+.14*np.sin(1.5*t+drift)+.05*np.cos(5.2*t)
        attack = rng.uniform(.19,.41) if kind=="horn" else rng.uniform(.7,1.53)
        add(track, at+rng.uniform(-.04,.04), level*swell*x*env(t,attack,1.5)/np.sqrt(singers),pan+rng.uniform(-.21,.21))


def bell(track, at, note, level):
    t = np.arange(RATE*8)/RATE
    f = 440*2**((note-69)/12)
    wave = sum(g*np.sin(tau*f*r*t)*np.exp(-t*d) for r,g,d in [
        (.5,.32,.61),(1,1,.68),(1.002,.47,.84),(1.2,.34,1.4),(1.5,.25,.91),
        (2.002,.53,1.25),(2.68,.17,2.3),(3.97,.12,3.1),(5.32,.083,4)])
    add(track,at,wave*level*env(t,.009,.5),-.51)


def drum(track, at, level):
    t = np.arange(RATE*2)/RATE
    x = np.sin(tau*(51*t-1.72*np.exp(-t*21)))*np.exp(-3.1*t)
    x += .56*np.sin(tau*86*t)*np.exp(-6*t)
    x += .31*noise(len(t),[95,340])*np.exp(-8*t)+.124*noise(len(t),[810,4800])*np.exp(-66*t)
    add(track,at,level*x*env(t,.002,.23),rng.uniform(-.25,.25))


def export(name, track, target):
    for c, dry in enumerate(track):
        t = np.arange(RATE*5)/RATE
        impulse = noise(len(t),[100,4800])*np.exp(-1.64*t)*env(t,.093,.6)
        impulse *= .225/np.linalg.norm(impulse)
        for delay in [.061,.113,.176,.251]:
            impulse[round(RATE*(delay+.004*c))]+=.16
        # Wrap reverb tails back to the beginning of the exact 90-second cycle.
        wet = fftconvolve(dry, impulse)
        dry += wet[:N]
        dry[:len(wet)-N] += wet[N:]
    track *= min(target/np.sqrt(np.mean(track**2)),.78/abs(track).max())
    print(name, "peak", abs(track).max(), "RMS", np.sqrt(np.mean(track**2)),flush=True)
    subprocess.run([get_ffmpeg_exe(),'-v','error','-y','-f','f32le','-ar',str(RATE),
        '-ac','2','-i','-','-c:a','libmp3lame','-b:a','112k',str(OUT/(name+'.mp3'))],
        input=track.T.astype('<f4').tobytes(),check=True)


if __name__ == "__main__":
    valley = np.zeros((2,N))
    siege = np.zeros_like(valley)
    for c in range(2):
        t = np.arange(N)/RATE
        valley[c] += noise(N,[121,925])*(.057+.023*np.cos(t*tau/18+c))*env(t,1,1)
    # Bass, divisi strings and upper chant. Each harmony lasts two measures.
    chords = [(38,45,53,64),(34,41,50,62),(29,41,48,60),(36,43,52,62),
              (38,45,53,65),(31,43,50,63),(34,41,53,62),(33,40,52,61),
              (38,45,53,62),(36,43,55,64),(34,41,50,65),(33,45,52,64)]
    for i,(bass,low,high,chant) in enumerate(chords):
        start=i*8
        voice(valley,start,bass,8,.56,-.15)
        voice(valley,start+.35,low,7.6,.31,.34)
        if i not in [0,7,11]:
            voice(valley,start+1,high,6.7,.25,-.48)
        voice(siege,start,chant,7.4,.35,-.23,'choir')
        voice(siege,start+1.2,high,6.5,.31,.41,'choir')
        if i in (2,3,6,7,8,9):
            voice(siege,start,low,3,.24,-.38,'horn')
            voice(siege,start+3,high,4,.21,-.22,'horn')
        for offset,level in [(0,.78),(3.5,.24),(4,.57),(6,.25)]:
            if i not in (0,11) or offset==0:
                drum(siege,start+offset,level)
    # Dawn rises a fifth. Veil answers with falling minor thirds.
    for at,note,duration in [(2,57,3),(5,64,2),(7,62,6),(15,60,3),(18,57,3),
            (33,65,4),(37,62,3),(40,63,3),(43,60,3),(46,58,4),(50,57,5),
            (65,57,2),(67,64,2),(69,69,3),(72,67,5),(78,65,2),(80,62,6)]:
        voice(valley,at,note,duration,.21,.17)
    for at,note in [(0,50),(16,53),(31,57),(55,52),(64,50),(88,45)]:
        bell(valley,at,note,.36)
    export('vespers',valley,.135)
    export('siege',siege,.118)
