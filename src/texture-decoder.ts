import * as decoder from '@babylonjs/ktx2decoder'
import { KhronosTextureContainer2 } from '@babylonjs/core/Misc/khronosTextureContainer2'
import type { AbstractEngine } from '@babylonjs/core/Engines/abstractEngine'
import '@babylonjs/core/Materials/Textures/Loaders/ktxTextureLoader'
import '@babylonjs/loaders/glTF/2.0/Extensions/KHR_texture_basisu'
import '@babylonjs/loaders/glTF/2.0/Extensions/EXT_meshopt_compression'
import { MeshoptCompression } from '@babylonjs/core/Meshes/Compression/meshoptCompression'
const base = new URL('decoders/ktx2/', new URL(import.meta.env.BASE_URL, document.baseURI))
const path = (name: string) => new URL(name, base).href
let configured = false
export function configureTextureDecoder(engine: AbstractEngine) {
  if (configured) return
  configured = true
  decoder.LiteTranscoder_UASTC_ASTC.WasmModuleURL = path('uastc_astc.wasm')
  decoder.LiteTranscoder_UASTC_BC7.WasmModuleURL = path('uastc_bc7.wasm')
  decoder.LiteTranscoder_UASTC_RGBA_UNORM.WasmModuleURL = path('uastc_rgba8_unorm_v2.wasm')
  decoder.LiteTranscoder_UASTC_RGBA_SRGB.WasmModuleURL = path('uastc_rgba8_srgb_v2.wasm')
  decoder.LiteTranscoder_UASTC_R8_UNORM.WasmModuleURL = path('uastc_r8_unorm.wasm')
  decoder.LiteTranscoder_UASTC_RG8_UNORM.WasmModuleURL = path('uastc_rg8_unorm.wasm')
  decoder.MSCTranscoder.JSModuleURL = path('msc_basis_transcoder.js')
  decoder.MSCTranscoder.WasmModuleURL = path('msc_basis_transcoder.wasm')
  decoder.ZSTDDecoder.WasmModuleURL = path('zstddec.wasm')
  KhronosTextureContainer2.DefaultNumWorkers = 0
  const caps = engine.getCaps()
  KhronosTextureContainer2.DefaultDecoderOptions.useRGBAIfASTCBC7NotAvailableWhenUASTC =
    !caps.astc && !caps.bptc
  new KhronosTextureContainer2(engine, { numWorkers: 0, binariesAndModulesContainer: { jsDecoderModule: decoder } })
  MeshoptCompression.Configuration = { decoder: { url: new URL('decoders/meshopt_decoder.js', new URL(import.meta.env.BASE_URL, document.baseURI)).href } }
}
