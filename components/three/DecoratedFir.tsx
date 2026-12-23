'use client'

import { useEffect, useMemo } from 'react'
import { smooth } from './creatures'
import { firMaterial, firTree, firTrunk } from './flora'

/** The fir under the Christmas lights: the same tree as in the woods, with more boughs. */
export function DecoratedFir() {
  const { geo, trunk, material } = useMemo(() => ({ geo: firTree(210), trunk: firTrunk(), material: firMaterial('#4c9a4e') }), [])
  useEffect(() => () => { geo.dispose(); trunk.dispose(); material.map?.dispose(); material.dispose() }, [geo, trunk, material])
  return (
    <group scale={0.142}>
      <mesh geometry={geo} material={material} />
      <mesh geometry={trunk} material={smooth('#6d5140', 1)} />
    </group>
  )
}
