// light.tags.mjs — what the look's light changes in Luminati's files (vite.config.mjs applies it at the build). Each does
// what Luminati did while the part is off: lightGrade, lightTone and aoInto give back what they were handed, untouched, and
// aoPass returns at once.
const F = 'engine/render/PostFX.js';
export default [
  [F, "import { GradeShader } from './shaders/GradeShader.js';", "import { GradeShader } from './shaders/GradeShader.js';\nimport { lightGrade } from '../../../ember3d/look/light-grade.js';\nimport { aoInto, aoPass } from '../../../ember3d/look/light-ao.js';\nimport { lightTone } from '../../../ember3d/look/light-tone.js';"],
  [F, 'this._gradeMat = makePostMaterial(GradeShader);', 'this._gradeMat = makePostMaterial(lightGrade(GradeShader));'],
  [F, 'this._output = /** @type {OutputPassRender} */ (new OutputPass());', 'this._output = /** @type {OutputPassRender} */ (lightTone(new OutputPass()));'],
  // (the contact shade: its pass once the scene is drawn, multiplied in where the picture is next copied)
  [F, 'this._compositeMat = makePostMaterial(DofCompositeShader, this._coc);', "this._compositeMat = makePostMaterial(aoInto(DofCompositeShader, 'pfxSafe(texelFetch(tColor, fp, 0).rgb)'), this._coc);"],
  [F, 'this._copyMat = makePostMaterial(CopyShader);', "this._copyMat = makePostMaterial(aoInto(CopyShader, 'pfxSafe(texelFetch(tDiffuse, ivec2(gl_FragCoord.xy), 0).rgb)'));"],
  [F, 'let hdr = this._sceneRT;', 'aoPass(this);\n    let hdr = this._sceneRT;'],
];
