// The game with its workshop left open, only for filming: tools for signs and props that a film needs. Built by trailer/build.mjs.
import '../src/main.js';
import * as THREE from 'three';
import { SVGLoader } from 'three/addons/loaders/SVGLoader.js';
import { createMaterial, applyMaterial } from '../src/core/material.js';
import { G } from '../src/core/globals.js';
import { wordmark } from '../src/ui/brand.js';
import { WEATHER } from '../src/core/sky.js';
window.__kit = { THREE, SVGLoader, createMaterial, applyMaterial, G, wordmark, WEATHER };
