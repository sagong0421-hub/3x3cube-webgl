"use strict";

// 06 p.10–14 / Chap4/cube: 정육면체의 면을 두 삼각형으로 나눕니다.
// 05 p.44, 56: 같은 모형을 translate로 배치하고 전체를 회전합니다.
var canvas, gl, program;
var points = [], colors = [], cubies = [];
var modelViewLoc, projectionLoc;
var theta = [24, -32, 0];
var rotationMatrix = mult(rotateZ(0), mult(rotateY(-32), rotateX(24)));
var zoom = 100, autoRotate = false;
var viewName = "전체 보기";
var layerTurn = {active:false, axis:0, direction:1, angle:0, selected:[], label:""};
var layerMessage = "큐브의 면을 클릭해서 선택하세요.";
var selectedFace = -1;
var trackingMouse = false, dragging = false;
var startX, startY, lastPos;
var pickStart, pickCount;
// ID 색은 스티커 색과 무관합니다. 04 p.52의 고유 색상으로 면을 구분합니다.
var faces = [
    {axis:2, layer:1, cw:-1, name:"초록 중심 면", id:vec4(1,0,0,1)},
    {axis:2, layer:-1, cw:1, name:"파랑 중심 면", id:vec4(0,1,0,1)},
    {axis:0, layer:-1, cw:1, name:"주황 중심 면", id:vec4(0,0,1,1)},
    {axis:0, layer:1, cw:-1, name:"빨강 중심 면", id:vec4(1,1,0,1)},
    {axis:1, layer:1, cw:-1, name:"흰색 중심 면", id:vec4(1,0,1,1)},
    {axis:1, layer:-1, cw:1, name:"노랑 중심 면", id:vec4(0,1,1,1)}
];

// 한 조각의 검은 몸체. 조각 간 중심 간격은 1.04, 한 변 길이는 0.96입니다.
var vertices = [
    vec4(-0.48, -0.48, 0.48, 1), vec4(-0.48, 0.48, 0.48, 1),
    vec4(0.48, 0.48, 0.48, 1), vec4(0.48, -0.48, 0.48, 1),
    vec4(-0.48, -0.48, -0.48, 1), vec4(-0.48, 0.48, -0.48, 1),
    vec4(0.48, 0.48, -0.48, 1), vec4(0.48, -0.48, -0.48, 1)
];

function quad(a, b, c, d, color) {
    var face = [a, b, c, a, c, d];
    for (var i = 0; i < face.length; i++) {
        points.push(face[i]);
        colors.push(color);
    }
}

function bodyFace(a, b, c, d, shade) {
    quad(vertices[a], vertices[b], vertices[c], vertices[d], vec4(shade, shade + 0.01, shade + 0.02, 1));
}

// 색상 면도 이미지가 아니라 사각형 두 삼각형입니다. p는 몸체 바로 바깥 면.
function makeCubie(x, y, z) {
    var first = points.length;
    bodyFace(1, 0, 3, 2, 0.075);
    bodyFace(2, 3, 7, 6, 0.055);
    bodyFace(3, 0, 4, 7, 0.045);
    bodyFace(6, 5, 1, 2, 0.13);
    bodyFace(4, 5, 6, 7, 0.07);
    bodyFace(5, 4, 0, 1, 0.09);
    var s = 0.415, p = 0.484;
    if (z === 1) quad(vec4(-s,s,p,1), vec4(-s,-s,p,1), vec4(s,-s,p,1), vec4(s,s,p,1), vec4(0.086,0.627,0.416,1));
    if (z === -1) quad(vec4(-s,-s,-p,1), vec4(-s,s,-p,1), vec4(s,s,-p,1), vec4(s,-s,-p,1), vec4(0.204,0.486,0.878,1));
    if (x === 1) quad(vec4(p,s,s,1), vec4(p,-s,s,1), vec4(p,-s,-s,1), vec4(p,s,-s,1), vec4(0.937,0.392,0.302,1));
    if (x === -1) quad(vec4(-p,s,-s,1), vec4(-p,-s,-s,1), vec4(-p,-s,s,1), vec4(-p,s,s,1), vec4(0.957,0.639,0.20,1));
    if (y === 1) quad(vec4(s,p,-s,1), vec4(-s,p,-s,1), vec4(-s,p,s,1), vec4(s,p,s,1), vec4(1,0.961,0.863,1));
    if (y === -1) quad(vec4(s,-p,s,1), vec4(-s,-p,s,1), vec4(-s,-p,-s,1), vec4(s,-p,-s,1), vec4(0.957,0.796,0.227,1));
    cubies.push({x:x, y:y, z:z, first:first, count:points.length - first,
        model:translate(x * 1.04, y * 1.04, z * 1.04)});
}

function buildCube() {
    for (var x = -1; x <= 1; x++) {
        for (var y = -1; y <= 1; y++) {
            for (var z = -1; z <= 1; z++) makeCubie(x, y, z);
        }
    }
}

function facePoint(face, u, v, distance) {
    if (face.axis === 0) return vec4(face.layer * distance, u, v, 1);
    if (face.axis === 1) return vec4(u, face.layer * distance, v, 1);
    return vec4(u, v, face.layer * distance, 1);
}

function faceRectangle(face, u0, v0, u1, v1, distance, color) {
    quad(facePoint(face,u0,v0,distance), facePoint(face,u1,v0,distance),
        facePoint(face,u1,v1,distance), facePoint(face,u0,v1,distance), color);
}

// 선택용 외곽면과 강조 테두리도 기존 quad의 삼각형으로 만듭니다.
function buildSelectionGeometry() {
    pickStart = points.length;
    for (var i = 0; i < faces.length; i++) {
        faceRectangle(faces[i], -1.524, -1.524, 1.524, 1.524, 1.524, faces[i].id);
    }
    pickCount = points.length - pickStart;
    var gold = vec4(1.0, 0.69, 0.19, 1);
    for (var j = 0; j < faces.length; j++) {
        var face = faces[j];
        face.frameStart = points.length;
        faceRectangle(face, -1.55, -1.55, 1.55, -1.495, 1.532, gold);
        faceRectangle(face, -1.55, 1.495, 1.55, 1.55, 1.532, gold);
        faceRectangle(face, -1.55, -1.495, -1.495, 1.495, 1.532, gold);
        faceRectangle(face, 1.495, -1.495, 1.55, 1.495, 1.532, gold);
        face.frameCount = points.length - face.frameStart;
    }
}

// 02 p.51 / 03 p.21: 배열 → 버퍼 → shader attribute 연결.
function makeAttribute(name, values) {
    var buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, flatten(values), gl.STATIC_DRAW);
    var location = gl.getAttribLocation(program, name);
    gl.vertexAttribPointer(location, 4, gl.FLOAT, false, 0, 0);
    gl.enableVertexAttribArray(location);
}

// 안내문은 제공된 Common/webgl-utils.js의 innerHTML 갱신 방식을 사용합니다.
function updateInterface() {
    document.getElementById("zoom-slider").value = zoom;
    document.getElementById("zoom-value").innerHTML = zoom + "%";
    document.getElementById("view-name").innerHTML = viewName;
    document.getElementById("motion-state").innerHTML = layerTurn.active ? layerTurn.label + " 회전 중" : (autoRotate ? "Y축 자동 회전 중" : "정지 상태");
    document.getElementById("layer-status").innerHTML = layerMessage;
    document.getElementById("selection-info").innerHTML = selectedFace < 0 ?
        "아직 선택한 면이 없어요" : '<b>'+faces[selectedFace].name+'</b>';
    document.getElementById("rotation-button").innerHTML = autoRotate ? "전체 자동 회전 멈추기" : "전체 자동 회전 켜기";
}

function setView(x, y, z, name) {
    theta = [x, y, z]; autoRotate = false; viewName = name;
    rotationMatrix = mult(rotateZ(z), mult(rotateY(y), rotateX(x)));
    clearSelection();
    updateInterface();
}

function resetView() {
    zoom = 100;
    setView(24, -32, 0, "전체 보기");
}

// 04 p.27, 37–38: 매 프레임 range의 현재 값을 읽어 드래그 중에도 확대를 반영합니다.
function syncZoomFromSlider() {
    zoom = 1 * document.getElementById("zoom-slider").value;
    document.getElementById("zoom-value").innerHTML = zoom + "%";
}

// 04 p.46–47의 onresize 방식. CSS 없이 canvas 크기와 viewport를 맞춥니다.
function resizeCanvas() {
    var width = window.innerWidth - 16;
    if (width > 640) width = 640;
    if (width < 1) width = 1;
    canvas.width = width;
    canvas.height = Math.floor(width * 0.8);
    gl.viewport(0, 0, canvas.width, canvas.height);
}

// 05 p.40, 50–56: 조각마다 현재 변환 행렬을 보관하고 회전 행렬을 누적합니다.
// 별도의 색상 순열이나 Euler 각 복원 없이, 위치와 방향을 같은 행렬로 유지합니다.
function axisRotation(axis, angle) {
    if (axis === 0) return rotateX(angle);
    if (axis === 1) return rotateY(angle);
    return rotateZ(angle);
}

function beginLayerTurn(axis, layer, direction, label) {
    if (layerTurn.active) return;
    autoRotate = false;
    layerTurn.axis = axis; layerTurn.direction = direction;
    layerTurn.angle = 0; layerTurn.label = label;
    layerTurn.selected = [];
    // translate의 마지막 열은 조각 중심 좌표: 제공 Common/MV.js, 05 p.58.
    // 90도 회전의 작은 부동소수점 오차를 허용하도록 칸 중심 주변의 범위를 비교합니다.
    var center = layer * 1.04;
    for (var i = 0; i < cubies.length; i++) {
        var coordinate = cubies[i].model[axis][3];
        layerTurn.selected.push(coordinate > center - 0.5 && coordinate < center + 0.5);
    }
    layerTurn.active = true;
    layerMessage = label + " 90° 회전 중 · 끝나면 다음 면을 돌릴 수 있어요.";
    updateInterface();
}

// 04 p.27 / 05 p.67: 각도를 점진적으로 증가시킨 뒤 정확히 90도 행렬을 확정합니다.
function advanceLayerTurn() {
    if (!layerTurn.active) return;
    layerTurn.angle += layerTurn.direction * 5;
    if (layerTurn.angle >= 90 || layerTurn.angle <= -90) {
        var rotation = axisRotation(layerTurn.axis, layerTurn.direction * 90);
        for (var i = 0; i < cubies.length; i++) {
            if (layerTurn.selected[i]) cubies[i].model = mult(rotation, cubies[i].model);
        }
        layerTurn.active = false;
        layerMessage = layerTurn.label + " 90° 회전 완료";
        updateInterface();
    }
}

function resetCube() {
    layerTurn.active = false; autoRotate = false;
    layerTurn.angle = 0; layerTurn.selected = [];
    for (var i = 0; i < cubies.length; i++) {
        var piece = cubies[i];
        piece.model = translate(piece.x * 1.04, piece.y * 1.04, piece.z * 1.04);
    }
    selectedFace = -1;
    layerMessage = "큐브를 초기화했어요. 돌릴 면을 클릭하세요.";
    updateInterface();
}

function clearSelection() {
    selectedFace = -1;
    layerMessage = "큐브의 면을 클릭해서 선택하세요.";
}

function turnSelected(clockwise) {
    if (layerTurn.active) return;
    if (selectedFace < 0) {
        layerMessage = "먼저 화면에 보이는 큐브 면을 클릭하세요.";
        updateInterface();
        return;
    }
    var face = faces[selectedFace];
    beginLayerTurn(face.axis, face.layer, clockwise ? face.cw : -face.cw,
        face.name + (clockwise ? " ↻" : " ↺"));
}

// 05 p.66, 69 / 제공 Chap4/trackball.js의 구면 좌표와 외적 회전 방식.
function trackballView(x, y) {
    var d = x*x + y*y;
    if (d < 1) return vec3(x, y, Math.sqrt(1 - d));
    var a = 1 / Math.sqrt(d);
    return vec3(x*a, y*a, 0);
}

// 04 p.40–42의 마우스 좌표. canvas 표시 크기와 픽셀 크기가 같으므로
// canvas 안의 상대 위치인 offsetX/Y를 바로 사용합니다.
function mousePosition(event) {
    return [event.offsetX, event.offsetY];
}

function startMotion(event) {
    if (event.button !== 0 || layerTurn.active) return;
    trackingMouse = true; dragging = false; autoRotate = false;
    startX = event.offsetX; startY = event.offsetY;
    var p = mousePosition(event);
    lastPos = trackballView(2*p[0]/canvas.width - 1, 1 - 2*p[1]/canvas.height);
    updateInterface();
}

function mouseMotion(event) {
    if (!trackingMouse) return;
    var mx = event.offsetX - startX, my = event.offsetY - startY;
    if (!dragging && mx*mx + my*my <= 16) return;
    if (!dragging) { dragging = true; clearSelection(); }
    var p = mousePosition(event);
    var curPos = trackballView(2*p[0]/canvas.width - 1, 1 - 2*p[1]/canvas.height);
    var dx = curPos[0]-lastPos[0], dy = curPos[1]-lastPos[1], dz = curPos[2]-lastPos[2];
    var axis = cross(lastPos, curPos);
    if (axis[0]*axis[0] + axis[1]*axis[1] + axis[2]*axis[2] > 0.00000001) {
        var angle = 90 * Math.sqrt(dx*dx + dy*dy + dz*dz);
        rotationMatrix = mult(rotate(angle, normalize(axis)), rotationMatrix);
    }
    lastPos = curPos; viewName = "드래그로 관찰";
    updateInterface();
}

function stopMotion(event) {
    if (!trackingMouse) return;
    trackingMouse = false;
    if (event.target === canvas && !dragging && !layerTurn.active) {
        var p = mousePosition(event);
        pickFace(p[0], p[1]);
    }
    dragging = false;
}

// 04 p.51–52: 후면 버퍼에 ID 색상을 그리고 즉시 읽은 뒤 정상 화면을 다시 그립니다.
// gl.readPixels의 RGBA/UNSIGNED_BYTE 호출 인자는 제공 pickCube 예제와 같습니다.
function pickFace(x, y) {
    selectedFace = -1;
    if (x >= 0 && x < canvas.width && y >= 0 && y < canvas.height) {
        drawScene(true);
        var pixel = new Uint8Array(4);
        gl.readPixels(Math.floor(x), canvas.height - 1 - Math.floor(y), 1, 1,
            gl.RGBA, gl.UNSIGNED_BYTE, pixel);
        for (var i = 0; i < faces.length; i++) {
            var match = true;
            for (var c = 0; c < 3; c++) {
                if (faces[i].id[c] === 1 ? pixel[c] < 200 : pixel[c] > 55) match = false;
            }
            if (match) selectedFace = i;
        }
    }
    layerMessage = selectedFace < 0 ? "빈 공간이에요. 큐브의 면을 클릭하세요." :
        "선택한 면을 ↺ / ↻ 버튼으로 돌려보세요.";
    updateInterface();
    drawScene(false);
}

// 04 p.30–38: onclick, select, range와 onchange 이벤트.
function setupControls() {
    canvas.addEventListener("mousedown", startMotion);
    canvas.addEventListener("mousemove", mouseMotion);
    document.addEventListener("mouseup", stopMotion);
    document.getElementById("zoom-slider").onchange = syncZoomFromSlider;
    document.getElementById("view-all").onclick = function() { setView(24, -32, 0, "전체 보기"); };
    document.getElementById("view-front").onclick = function() { setView(0, 0, 0, "초록 면 정면"); };
    document.getElementById("view-back").onclick = function() { setView(0, 180, 0, "파랑 면 정면"); };
    document.getElementById("view-left").onclick = function() { setView(0, 90, 0, "주황 면 정면"); };
    document.getElementById("view-right").onclick = function() { setView(0, -90, 0, "빨강 면 정면"); };
    document.getElementById("view-top").onclick = function() { setView(90, 0, 0, "흰색 면 정면"); };
    document.getElementById("view-bottom").onclick = function() { setView(-90, 0, 0, "노랑 면 정면"); };
    document.getElementById("rotation-button").onclick = function() { autoRotate = !autoRotate; clearSelection(); viewName = "자동 관찰"; updateInterface(); };
    document.getElementById("reset-button").onclick = resetView;
    document.getElementById("cube-reset-button").onclick = resetCube;
    document.getElementById("selected-cw").onclick = function() { turnSelected(true); };
    document.getElementById("selected-ccw").onclick = function() { turnSelected(false); };
}

// 04 p.27 / 05 p.56 / 06 p.68: 각도 갱신, 행렬 계산, uniform 전달, drawArrays.
function drawScene(picking) {
    if (picking) gl.clearColor(0, 0, 0, 1);
    else gl.clearColor(0.914, 0.929, 0.941, 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    var aspect = canvas.width / canvas.height;
    var view = lookAt(vec3(0, 0, 9), vec3(0, 0, 0), vec3(0, 1, 0));
    var projection = perspective(43 * 100 / zoom, aspect, 0.1, 30);
    gl.uniformMatrix4fv(projectionLoc, false, flatten(projection));
    if (picking) {
        gl.uniformMatrix4fv(modelViewLoc, false, flatten(mult(view, rotationMatrix)));
        gl.drawArrays(gl.TRIANGLES, pickStart, pickCount);
        return;
    }
    var movingLayer;
    if (layerTurn.active) movingLayer = axisRotation(layerTurn.axis, layerTurn.angle);
    for (var i = 0; i < cubies.length; i++) {
        var piece = cubies[i];
        var localModel = piece.model;
        if (layerTurn.active && layerTurn.selected[i]) localModel = mult(movingLayer, localModel);
        var model = mult(rotationMatrix, localModel);
        gl.uniformMatrix4fv(modelViewLoc, false, flatten(mult(view, model)));
        gl.drawArrays(gl.TRIANGLES, piece.first, piece.count);
    }
    if (selectedFace >= 0 && !layerTurn.active) {
        var face = faces[selectedFace];
        gl.uniformMatrix4fv(modelViewLoc, false, flatten(mult(view, rotationMatrix)));
        gl.drawArrays(gl.TRIANGLES, face.frameStart, face.frameCount);
    }
}

function render() {
    syncZoomFromSlider();
    advanceLayerTurn();
    if (autoRotate) {
        rotationMatrix = mult(rotateY(1), rotationMatrix);
        updateInterface();
    }
    drawScene(false);
    requestAnimFrame(render);
}

window.onload = function init() {
    canvas = document.getElementById("gl-canvas");
    gl = WebGLUtils.setupWebGL(canvas);
    if (!gl) return;
    resizeCanvas();
    window.onresize = resizeCanvas;
    gl.clearColor(0.914, 0.929, 0.941, 1);
    gl.enable(gl.DEPTH_TEST);
    program = initShaders(gl, "vertex-shader", "fragment-shader");
    if (program === -1) return;
    gl.useProgram(program);
    buildCube();
    buildSelectionGeometry();
    makeAttribute("vPosition", points);
    makeAttribute("vColor", colors);
    modelViewLoc = gl.getUniformLocation(program, "modelViewMatrix");
    projectionLoc = gl.getUniformLocation(program, "projectionMatrix");
    setupControls();
    updateInterface();
    render();
};
