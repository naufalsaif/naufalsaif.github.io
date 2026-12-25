// Becak yang mangkal di depan gerbang. Menghadap ke sumbu z.
import * as THREE from 'three';
import { loadSet, mesh } from './assets.js';

export const createBecak = async () => new THREE.Group().add(mesh((await loadSet('becak')).get('becak'), { far: 30 }));
