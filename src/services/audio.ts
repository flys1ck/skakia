import captureUrl from "@assets/audio/capture.mp3";
import moveUrl from "@assets/audio/move.mp3";
import { useSettings } from "@stores/useSettings";
import { Howl } from "howler";

const SOUND_URLS = { move: moveUrl, capture: captureUrl };
type AudioName = keyof typeof SOUND_URLS;

const sounds = new Map<AudioName, Howl>();

function getSound(name: AudioName) {
  let sound = sounds.get(name);
  if (!sound) {
    sound = new Howl({ src: [SOUND_URLS[name]] });
    sounds.set(name, sound);
  }
  return sound;
}

/**
 * Loading the sounds and starting the audio output takes long enough to hear, so it should be done before the first
 * move is played.
 */
export function preloadAudio() {
  const isOutputStarted = sounds.size > 0;
  const moveSound = getSound("move");
  getSound("capture");
  if (isOutputStarted) return;

  // Howler only starts the output when something plays
  moveSound.volume(0);
  moveSound.play();
}

export function playAudio(name: AudioName) {
  const volume = useSettings().soundVolume[0] / 100;
  if (volume === 0) return;

  const sound = getSound(name);
  sound.volume(volume);
  sound.play();
}
