import Webcam from './lib/webcam.js'
import Screen from './lib/screenmedia.js'
import { debugLog } from './lib/log.js'

/** @import REGL from 'regl' */
class HydraSource {
  /**
   * @param {object} obj
   * @param {REGL.Regl} obj.regl
   * @param {number} obj.width
   * @param {number} obj.height
   * @param {*} obj.pb
   * @param {string=} obj.label
   */
  constructor ({ regl, width, height, pb, label = ""}) {
    this.label = label
    this.regl = regl
    this.src = null
    this.dynamic = true
    this.width = width
    this.height = height
    this.tex = this.regl.texture({
      //  shape: [width, height]
      shape: [ 1, 1 ]
    })
    this.pb = pb
    this.promise = Promise.resolve(false);
  }

  /**
   * @returns {Promise<boolean>}
   */
  ready() {
    return this.promise;
  }

  /**
   * 
   * @param {object} obj 
   * @param {boolean=} obj.dynamic
   * @param {REGL.TextureImageData=} obj.src
   * @param {REGL.Texture2DOptions=} params
   * @returns {Promise<boolean>}
   */
  init ({dynamic, src}={}, params) {
    if (src != undefined) {
      this.src = src
      this.tex = this.regl.texture({ data: this.src, ...params })
    }
    if (dynamic != undefined) this.dynamic = dynamic
    return this.promise = Promise.resolve(true);
  }

  /**
   * @param {*} index 
   * @param {REGL.Texture2DOptions=} params 
   * @returns {Promise<boolean>}
   */
  initCam (index, params) {
    const self = this
    return this.promise = Webcam(index)
      .then(response => this.init({src: response.video, dynamic: true}, params))
      .catch(err => {console.log('could not get camera', err); return false})
  }

  /**
   * @param {string} url 
   * @param {REGL.Texture2DOptions=} params 
   * @returns {Promise<boolean>}
   */  
  initVideo (url = '', params) {
    // const self = this
    const vid = document.createElement('video')
    vid.crossOrigin = 'anonymous'
    vid.autoplay = true
    vid.loop = true
    vid.muted = true // mute in order to load without user interaction
    return this.promise = new Promise((resolve, reject) => {
      vid.addEventListener('loadeddata', () => {
        vid.play()
        resolve(vid)
      })
      vid.addEventListener('error', (error) => reject(error));
      vid.src = url
    }).then((vid) => this.init({dynamic: true, src: vid}, params))
  }

  /**
   * @param {string} url 
   * @param {REGL.Texture2DOptions=} params 
   * @returns {Promise<boolean>}
   */  
  initImage (url = '', params) {
    const img = document.createElement('img')
    img.crossOrigin = 'anonymous'
    return this.promise = new Promise((resolve, reject) => {
      img.src = url
      img.onload = () => {
        resolve(img)
      }
      img.onerror = (error) => {
        reject(error)
      }
    }).then((img) => this.init({dynamic: false, src: img}, params))
  }

  /**
   * @param {string} streamName 
   * @param {REGL.Texture2DOptions=} params 
   * @returns {Promise<boolean>}
   */   
  initStream (streamName, params) {
    //  console.log("initing stream!", streamName)
    let self = this
    if (streamName && this.pb) {
      return this.promise = new Promise((resolve, reject) => {
        this.pb.initSource(streamName)
        this.pb.on('got video', function (nick, video) {
          if (nick === streamName) {
            resolve(video);
          }
          // TODO: should this do a reject?
        });
      }).then((video) => this.init({dynamic: true, src: video}, params)) 
    } else {
      return Promise.resolve(false)
    }
  }

  // index only relevant in atom-hydra + desktop apps
  initScreen (index = 0, params) {
    return this.promise = Screen()
      .then((response) => this.init({src: response.video, dynamic: true}, params))
      .catch(err => {console.log('could not get screen', err); return false})
  }

  /** @type {Record<string,CanvasRenderingContext2D>} */
  // cache for the canvases, so we don't create them every time
  canvases = {}

  /**
   * Creates a canvas and returns the 2d context
   * 
   * Note: This directly returns the context, not a promise like the other init methods
   *  
   * @param {number=} width 
   * @param {number=} height 
   * @returns {CanvasRenderingContext2D}
   */
  initCanvas (width = 1000, height = 1000) {
    if (this.canvases[this.label] == undefined) {
      const canvas = document.createElement("canvas");
      const ctx = canvas.getContext('2d')
      if(ctx != null)
        this.canvases[this.label] = ctx
    }

    const ctx = this.canvases[this.label]
    const canvas = ctx.canvas
    if (canvas.width !== width && canvas.height !== height) {
      canvas.width = width
      canvas.height = height
    } else {
      ctx.clearRect(0, 0, width, height)
    }
    this.init({ src: canvas, dynamic: true })

    this.dynamic = true
    return ctx
  }

  /**
   * @param {number} width 
   * @param {number} height 
   */
  resize (width, height) {
    this.width = width
    this.height = height
  }

  clear () {
    if (this.src && this.src.srcObject) {
      if (this.src.srcObject.getTracks) {
        this.src.srcObject.getTracks().forEach(track => track.stop())
      }
    }
    this.src = null
    this.tex = this.regl.texture({ shape: [ 1, 1 ] })
    this.promise = Promise.resolve(false);
  }

  tick (time) {
    //  console.log(this.src, this.tex.width, this.tex.height)
    if (this.src && this.dynamic === true) {
      if ('videoWidth' in this.src && this.src.videoWidth !== this.tex.width) {
        debugLog(
          this.src.videoWidth,
          this.src.videoHeight,
          this.tex.width,
          this.tex.height
        )
        this.tex.resize(this.src.videoWidth, this.src.videoHeight)
      }

      if ('width' in this.src && this.src.width !== this.tex.width) {
        this.tex.resize(this.src.width, this.src.height)
      }

      this.tex.subimage(this.src)
    }
  }

  getTexture () {
    return this.tex
  }
}

export default HydraSource
