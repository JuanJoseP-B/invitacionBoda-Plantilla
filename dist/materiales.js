const weddingMaterialMotion = (() => {
  const segments = 40;
  const coolSilkLight = new Float32Array([.79, .88, 1]);
  const coolPaperLight = new Float32Array([.78, .86, 1]);
  const stride = 7;
  const vertices = new Float32Array((segments + 1) ** 2 * stride);
  const indices = [];
  const rows = segments + 1;
  for (let row = 0; row < segments; row++) {
    for (let col = 0; col < segments; col++) {
      const top = row * rows + col;
      indices.push(top, top + 1, top + rows, top + 1, top + rows + 1, top + rows);
    }
  }

  const vertexSource = `
    attribute vec3 position;
    attribute vec2 uv;
    attribute vec2 surface;
    varying vec2 texCoord;
    varying vec2 illumination;
    void main() {
      gl_Position = vec4(position.x * 2.0 - 1.0, 1.0 - position.y * 2.0, position.z, 1.0);
      texCoord = uv;
      illumination = surface;
    }
  `;
  const fragmentSource = `
    precision mediump float;
    uniform sampler2D material;
    uniform vec3 highlight;
    uniform float shadowPass;
    uniform float fade;
    varying vec2 texCoord;
    varying vec2 illumination;
    void main() {
      if (shadowPass > 0.5) {
        float edge = smoothstep(0.0, 0.13, texCoord.x) * (1.0 - smoothstep(0.87, 1.0, texCoord.x));
        gl_FragColor = vec4(0.045, 0.085, 0.16, 0.42 * edge * fade);
        return;
      }
      vec3 grain = texture2D(material, texCoord).rgb;
      vec3 color = grain * illumination.x + highlight * illumination.y;
      gl_FragColor = vec4(color, fade);
    }
  `;

  function createSurface(canvas, image) {
    const gl = canvas.getContext("webgl", { alpha: true, antialias: true, premultipliedAlpha: true });
    if (!gl) return null;

    const program = gl.createProgram();
    for (const [type, source] of [[gl.VERTEX_SHADER, vertexSource], [gl.FRAGMENT_SHADER, fragmentSource]]) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) return null;
      gl.attachShader(program, shader);
      gl.deleteShader(shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
    gl.useProgram(program);

    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, vertices.byteLength, gl.DYNAMIC_DRAW);
    const indexBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, indexBuffer);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(indices), gl.STATIC_DRAW);
    for (const [name, size, offset] of [["position", 3, 0], ["uv", 2, 3], ["surface", 2, 5]]) {
      const location = gl.getAttribLocation(program, name);
      gl.enableVertexAttribArray(location);
      gl.vertexAttribPointer(location, size, gl.FLOAT, false, stride * 4, offset * 4);
    }
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.enable(gl.BLEND);
    gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    const highlight = gl.getUniformLocation(program, "highlight");
    const shadowPass = gl.getUniformLocation(program, "shadowPass");
    const fade = gl.getUniformLocation(program, "fade");

    function clear() {
      const { width, height } = canvas.getBoundingClientRect();
      const ratio = Math.min(window.devicePixelRatio || 1, 1.5);
      const pixelsWide = Math.round(width * ratio);
      const pixelsHigh = Math.round(height * ratio);
      if (canvas.width !== pixelsWide || canvas.height !== pixelsHigh) {
        canvas.width = pixelsWide;
        canvas.height = pixelsHigh;
      }
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      return width / Math.max(height, 1);
    }

    function paint(color, opacity, shadow = false) {
      gl.uniform3fv(highlight, color);
      gl.uniform1f(shadowPass, shadow ? 1 : 0);
      gl.uniform1f(fade, opacity);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, vertices);
      gl.drawElements(gl.TRIANGLES, indices.length, gl.UNSIGNED_SHORT, 0);
    }

    return { clear, paint, imageRatio: image.naturalWidth / image.naturalHeight };
  }

  function clamp(value) {
    return Math.min(1, Math.max(0, value));
  }

  function smooth(value) {
    const t = clamp(value);
    return t * t * (3 - 2 * t);
  }

  // Each row is pulled at a different moment. The damped rebound leaves the hem
  // moving briefly after the tieback has reached the edge of the arch.
  function curtainRows(progress, right) {
    const tension = new Float32Array(rows);
    for (let row = 0; row < rows; row++) {
      const v = row / segments;
      const lag = (v < .48 ? .15 * (.48 - v) : .42 * (v - .48)) + (right ? .045 : 0);
      const travel = clamp((progress - lag) / (1 - lag));
      const lift = smooth(travel / .72);
      const rebound = Math.sin(clamp((travel - .54) / .46) * 2.6 * Math.PI) *
        smooth((travel - .54) / .13) * (1 - travel) ** 2 * .5;
      tension[row] = lift + rebound;
    }
    return tension;
  }

  function fillCurtain(progress, right, shadow) {
    const tension = curtainRows(progress, right);
    const side = right ? -1 : 1;
    let index = 0;
    for (let row = 0; row < rows; row++) {
      const v = row / segments;
      const pull = tension[row];
      const waist = Math.exp(-((v - .48) ** 2) / .038);
      const gathered = .185 - waist * .105 + .033 * v;
      const width = .547 * (1 - pull) + gathered * pull;
      for (let col = 0; col < rows; col++) {
        const u = col / segments;
        const diagonal = (v < .48 ? v / .48 : (1 - v) / .52) * pull;
        const phase = u * (32 + 11 * pull) + diagonal * (2.3 - u * 4.4) +
          Math.sin(v * 7 - pull * 5) * 1.15 + Math.sin(u * 15 + v * 4) * .58;
        const pleat = Math.sin(phase);
        const wake = Math.sin(v * 13 - progress * 13 + u * 4) * Math.sin(Math.PI * progress);
        const billow = Math.sin(Math.PI * v) * (.09 + u * .91);
        const offset = -.044 + u * width + billow * (pleat * .011 + wake * .016);
        const hem = v ** 4 * (.027 * pull * u + pleat * .009 * (1 + pull));
        const light = .83 + pleat * (.13 + pull * .07) + .055 * wake;
        const shine = Math.max(0, Math.cos(phase - .24)) ** 6 * (.11 + pull * .06);
        vertices[index++] = (right ? 1 : 0) + side * offset + (shadow ? side * .016 : 0);
        vertices[index++] = -.014 + v * 1.038 - hem + (shadow ? .011 : 0);
        vertices[index++] = billow * pleat * .12;
        vertices[index++] = u;
        vertices[index++] = v;
        vertices[index++] = light;
        vertices[index++] = shine;
      }
    }
  }

  function paintCurtains(surface, progress) {
    surface.clear();
    for (const shadow of [true, false]) {
      for (const right of [false, true]) {
        fillCurtain(progress, right, shadow);
        surface.paint(coolSilkLight, 1, shadow);
      }
    }
  }

  function paintPaper(surface, progress) {
    const viewportRatio = surface.clear();
    const textureWidth = Math.min(1, viewportRatio / surface.imageRatio);
    const textureHeight = Math.min(1, surface.imageRatio / viewportRatio);
    const turn = smooth(progress) * 1.91;
    let index = 0;
    for (let row = 0; row < rows; row++) {
      const v = row / segments;
      for (let col = 0; col < rows; col++) {
        const u = col / segments;
        const depth = .224 + .331 * (1 - Math.abs(2 * u - 1));
        const length = v * depth;
        const strain = Math.sin(Math.PI * progress);
        const crease = Math.sin(23 * u + 5 * v) + .45 * Math.sin(43 * u - 8 * v);
        const flex = strain * v * (.34 * (1 - v) + crease * .023 * v);
        const localAngle = turn + flex;
        const raised = length * Math.sin(localAngle);
        const perspective = 1 + raised * .24;
        const light = Math.cos(localAngle * .79) * .21 + .79 + crease * strain * v * .052;
        const gleam = Math.max(0, crease - .47) * strain * v * .075;
        vertices[index++] = (u - .5) * perspective + .5;
        vertices[index++] = length * Math.cos(localAngle) * perspective - progress ** 5 * .022;
        vertices[index++] = raised * -.5;
        vertices[index++] = (1 - textureWidth) * .5 + u * textureWidth;
        vertices[index++] = (1 - textureHeight) * .48 + length * textureHeight;
        vertices[index++] = light;
        vertices[index++] = gleam;
      }
    }
    surface.paint(coolPaperLight, 1);
  }

  async function loadSurface(canvas, source) {
    const image = new Image();
    image.src = source;
    try {
      await image.decode();
      return createSurface(canvas, image);
    } catch {
      return null;
    }
  }

  function play(duration, paint) {
    return new Promise(resolve => {
      let start;
      function frame(now) {
        start ??= now;
        const progress = clamp((now - start) / duration);
        paint(progress);
        if (progress < 1) requestAnimationFrame(frame);
        else resolve();
      }
      requestAnimationFrame(frame);
    });
  }

  async function prepare(opening) {
    const fabric = opening.querySelector(".curtain-mesh");
    const flap = opening.querySelector(".paper-mesh");
    const [cloth, paper] = await Promise.all([
      loadSurface(fabric, "assets/seda-cortinas.jpg"),
      loadSurface(flap, "assets/relieve-azul.jpg"),
    ]);
    if (!cloth || !paper) return null;

    fabric.hidden = false;
    opening.classList.add("mesh-materials");
    paintCurtains(cloth, 0);
    new ResizeObserver(() => {
      if (opening.classList.contains("scene-settled")) paintCurtains(cloth, 1);
      else if (!opening.classList.contains("curtains-opening")) paintCurtains(cloth, 0);
    }).observe(fabric);

    return {
      async liftPaper() {
        flap.hidden = false;
        paintPaper(paper, 0);
        await play(1120, progress => paintPaper(paper, progress));
        flap.hidden = true;
      },
      openCurtains() {
        return play(2350, progress => paintCurtains(cloth, progress));
      },
    };
  }

  return { prepare };
})();
