import fs from 'fs'
import zlib from 'zlib'

const iconsDir = 'E:/project/ai-git-report/GitDiary-Tauri/src-tauri/icons'
if (!fs.existsSync(iconsDir)) {
  fs.mkdirSync(iconsDir, { recursive: true })
}

function crc32(data) {
  let crc = 0xffffffff
  const table = []
  for (let i = 0; i < 256; i++) {
    let c = i
    for (let j = 0; j < 8; j++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
    }
    table[i] = c
  }
  for (let i = 0; i < data.length; i++) {
    crc = table[(crc ^ data[i]) & 0xff] ^ (crc >>> 8)
  }
  return (crc ^ 0xffffffff) >>> 0
}

function createChunk(type, data) {
  const length = Buffer.alloc(4)
  length.writeUInt32BE(data.length)
  const typeBuffer = Buffer.from(type)
  const crcVal = crc32(Buffer.concat([typeBuffer, data]))
  const crcBuffer = Buffer.alloc(4)
  crcBuffer.writeUInt32BE(crcVal)
  return Buffer.concat([length, typeBuffer, data, crcBuffer])
}

function createPng(size) {
  const pngSignature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])

  const ihdrData = Buffer.alloc(13)
  ihdrData.writeUInt32BE(size, 0)
  ihdrData.writeUInt32BE(size, 4)
  ihdrData[8] = 8
  ihdrData[9] = 2
  ihdrData[10] = 0
  ihdrData[11] = 0
  ihdrData[12] = 0
  const ihdr = createChunk('IHDR', ihdrData)

  const rawData = []
  for (let y = 0; y < size; y++) {
    rawData.push(0)
    for (let x = 0; x < size; x++) {
      rawData.push(79, 70, 229, 255)
    }
  }
  const compressed = zlib.deflateSync(Buffer.from(rawData))
  const idat = createChunk('IDAT', compressed)
  const iend = createChunk('IEND', Buffer.alloc(0))

  return Buffer.concat([pngSignature, ihdr, idat, iend])
}

const png32 = createPng(32)
const png128 = createPng(128)
const png256 = createPng(256)

fs.writeFileSync(iconsDir + '/32x32.png', png32)
fs.writeFileSync(iconsDir + '/128x128.png', png128)
fs.writeFileSync(iconsDir + '/128x128@2x.png', png256)

function createIco(pngBuffers) {
  const sizes = [32, 128, 256]
  const numImages = pngBuffers.length
  const headerSize = 6
  const dirEntrySize = 16
  const dirSize = dirEntrySize * numImages

  let offset = headerSize + dirSize
  const entries = []

  for (let i = 0; i < pngBuffers.length; i++) {
    const size = sizes[i]
    entries.push({
      width: size === 256 ? 0 : size,
      height: size === 256 ? 0 : size,
      size: pngBuffers[i].length,
      offset: offset,
    })
    offset += pngBuffers[i].length
  }

  const header = Buffer.alloc(headerSize)
  header.writeUInt16LE(0, 0)
  header.writeUInt16LE(1, 2)
  header.writeUInt16LE(numImages, 4)

  const dir = Buffer.alloc(dirSize)
  for (let i = 0; i < entries.length; i++) {
    const offset2 = i * dirEntrySize
    dir.writeUInt8(entries[i].width, offset2)
    dir.writeUInt8(entries[i].height, offset2 + 1)
    dir.writeUInt8(0, offset2 + 2)
    dir.writeUInt8(0, offset2 + 3)
    dir.writeUInt16LE(1, offset2 + 4)
    dir.writeUInt16LE(32, offset2 + 6)
    dir.writeUInt32LE(entries[i].size, offset2 + 8)
    dir.writeUInt32LE(entries[i].offset, offset2 + 12)
  }

  return Buffer.concat([header, dir, ...pngBuffers])
}

const ico = createIco([png32, png128, png256])
fs.writeFileSync(iconsDir + '/icon.ico', ico)

const icnsBuffer = Buffer.concat([
  Buffer.from('icns'),
  Buffer.alloc(4),
  Buffer.from('ic07'),
  Buffer.alloc(4),
  png128,
])
icnsBuffer.writeUInt32BE(icnsBuffer.length, 4)
icnsBuffer.writeUInt32BE(png128.length + 8, 12)
fs.writeFileSync(iconsDir + '/icon.icns', icnsBuffer)

console.log('Icons created successfully')
