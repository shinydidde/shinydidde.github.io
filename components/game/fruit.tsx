'use client'

import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

export const RED = new THREE.MeshPhysicalMaterial({ color: '#d3122f', roughness: 0.18, clearcoat: 1, emissive: '#5a0010', emissiveIntensity: 0.5 })
const STEM = new THREE.MeshStandardMaterial({ color: '#5d8a34', side: THREE.DoubleSide })
const FRUIT = new THREE.SphereGeometry(0.125, 18, 14)
const LEAF = new THREE.CircleGeometry(0.11, 10).scale(1, 0.45, 1).translate(0.1, 0, 0)
const STALKS = [-1, 1].map(k => new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(new THREE.Vector3(k * 0.12, 0.06, 0), new THREE.Vector3(k * 0.09, 0.24, 0), new THREE.Vector3(0, 0.32, 0)), 8, 0.011, 5))
/** Two cherries on a stalk. What else would Cherry's game collect? */
export const Cherries = () => (
  <>
    {[-1, 1].map((k, i) => <group key={k}><mesh geometry={FRUIT} material={RED} position={[k * 0.12, k * 0.03 - 0.03, 0]} /><mesh geometry={STALKS[i]} material={STEM} /></group>)}
    <mesh geometry={LEAF} material={STEM} position={[0, 0.31, 0]} rotation={[0.3, 0, 0.35]} />
  </>
)
export const GOLD = '#ffc233'
export const HEART = (() => {
  const s = new THREE.Shape()
  s.moveTo(0, -0.2)
  s.bezierCurveTo(-0.34, 0.03, -0.25, 0.27, -0.1, 0.25)
  s.bezierCurveTo(-0.04, 0.24, 0, 0.18, 0, 0.15)
  s.bezierCurveTo(0, 0.18, 0.04, 0.24, 0.1, 0.25)
  s.bezierCurveTo(0.25, 0.27, 0.34, 0.03, 0, -0.2)
  return new THREE.ExtrudeGeometry(s, { depth: 0.08, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 4 }).translate(0, 0, -0.04)
})()

const BONE = mergeGeometries([
  new THREE.CylinderGeometry(0.075, 0.075, 0.56, 16).rotateZ(Math.PI / 2),
  ...[-1, 1].flatMap(x => [-1, 1].map(y => new THREE.SphereGeometry(0.125, 18, 14).translate(x * 0.3, y * 0.095, 0))),
]).rotateZ(0.6)
const SHINY = new THREE.MeshPhysicalMaterial({ color: '#ffc83d', roughness: 0.2, clearcoat: 1, emissive: '#c06a00', emissiveIntensity: 0.55 })
/** Cherry's golden bone. Three are hidden in every stage. */
export const Bone = () => <mesh geometry={BONE} material={SHINY} castShadow />
