
  const THREE = await import('https://unpkg.com/three@0.160.0/build/three.module.js');

  const canvas = document.getElementById('demo-3d-building');
  if (canvas) initBuilding(canvas);
export {};

  function initBuilding(canvas) {
    const w = () => canvas.clientWidth;
    const h = () => canvas.clientHeight;

    const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(w(), h(), false);

    const scene = new THREE.Scene();

    const camera = new THREE.PerspectiveCamera(32, w() / h(), 0.1, 200);
    camera.position.set(18, 11, 22);
    camera.lookAt(0, 2.5, 0);

    scene.add(new THREE.AmbientLight(0xffffff, 0.55));
    const sun = new THREE.DirectionalLight(0xffffff, 0.85);
    sun.position.set(14, 20, 10);
    scene.add(sun);
    const fill = new THREE.DirectionalLight(0xffffff, 0.25);
    fill.position.set(-10, 5, -6);
    scene.add(fill);

    /* Ombrière photovoltaïque — variante CENTERED_POST (TopSteel default)
       Référence : packages/cad/src/TopSteelCAD/building-estimator/templates/ombriere.template.ts
         length    : 15 m (raccourci pour cadrage caméra, vs 20 m dans TopSteel)
         width     : 10 m
         clearH    : 3.0 m (hauteur libre)
         postSpacing : 5 m  → 4 portiques
         tilt      : 15° (inclinaison panneaux solaires)
         postProfile : IPE 240 (poteau)
         beamProfile : IPE 200 (traverse)
         purlinProfile : IPE 140 (panne)
         steelGrade : S235
    */
    const L = 15;
    const W = 10;
    const H = 3.0;
    const halfL = L / 2;
    const halfW = W / 2;
    const tilt = 15 * Math.PI / 180;
    const postSpacing = 5;
    const numPortiques = 4;

    const steelMat = new THREE.MeshStandardMaterial({ color: 0x2a2622, roughness: 0.65, metalness: 0.45 });
    const aluMat   = new THREE.MeshStandardMaterial({ color: 0x9a958a, roughness: 0.4,  metalness: 0.75 });
    const panelMat = new THREE.MeshStandardMaterial({ color: 0x0d1f3a, roughness: 0.18, metalness: 0.85 });
    const cellLines = new THREE.LineBasicMaterial({ color: 0x4a5a78, transparent: true, opacity: 0.55 });

    const group = new THREE.Group();

    // Profil dimensions (mm → exagérés pour visualisation)
    const ipe240 = { h: 0.40, b: 0.22 }; // poteau (IPE 240 stylisé)
    const ipe200 = { h: 0.32, b: 0.18 }; // traverse
    const ipe140 = { h: 0.20, b: 0.13 }; // panne

    // 4 portiques — chaque portique = 1 poteau central + 1 traverse transversale
    for (let i = 0; i < numPortiques; i++) {
      const x = -halfL + (i / (numPortiques - 1)) * L;

      // Poteau central (IPE 240)
      const post = new THREE.Mesh(
        new THREE.BoxGeometry(ipe240.b, H, ipe240.h),
        steelMat
      );
      post.position.set(x, H / 2, 0);
      group.add(post);

      // Traverse transversale (IPE 200) — au-dessus du poteau, dans le sens de la largeur
      // Inclinée pour suivre la pente des panneaux
      const beamLen = W;
      const beam = new THREE.Mesh(
        new THREE.BoxGeometry(ipe200.b, ipe200.h, beamLen),
        steelMat
      );
      // Centrée verticalement — légèrement au-dessus du poteau
      beam.position.set(x, H + ipe200.h / 2 + 0.04, 0);
      beam.rotation.x = -tilt; // inclinaison 15°
      group.add(beam);
    }

    // Pannes longitudinales (IPE 140) — dans le sens de la longueur, sur les traverses inclinées
    const numPurlins = 5;
    const purlinSpacing = W / (numPurlins - 1);
    for (let p = 0; p < numPurlins; p++) {
      const z = -halfW + p * purlinSpacing;
      // Hauteur calculée selon l'inclinaison à cette profondeur z
      const y = H + ipe200.h + 0.10 + z * Math.sin(tilt);
      const purlin = new THREE.Mesh(
        new THREE.BoxGeometry(L, ipe140.h, ipe140.b),
        steelMat
      );
      purlin.position.set(0, y, z * Math.cos(tilt));
      // Tourner légèrement pour suivre la pente (inclinaison Z des pannes)
      purlin.rotation.x = -tilt;
      // Adjustment en Y pour rester sur les traverses
      group.add(purlin);
    }

    // Cadre alu de support des panneaux (sur les bords longitudinaux)
    [-halfW, halfW].forEach((z) => {
      const y = H + ipe200.h + 0.10 + z * Math.sin(tilt);
      const f = new THREE.Mesh(
        new THREE.BoxGeometry(L + 0.4, 0.10, 0.10),
        aluMat
      );
      f.position.set(0, y + 0.10, z * Math.cos(tilt));
      f.rotation.x = -tilt;
      group.add(f);
    });

    // Grille de panneaux PV — disposés dans le plan incliné
    // Panneau Longi 540W : 2.28m × 1.13m, paysage (long edge = X)
    // Couvrir L × W projeté sur le plan incliné
    const panelLong  = 2.28; // côté long (le long de X)
    const panelShort = 1.13; // côté court (le long de Z, inclinaison)
    const gap = 0.04;
    const panelCols = Math.floor(L / (panelLong + gap));     // ~6 colonnes
    const panelRows = Math.floor(W / (panelShort + gap));    // ~8 rangées

    // Groupe des panneaux : positionné au-dessus des pannes, incliné de 15°
    const panelsGroup = new THREE.Group();
    panelsGroup.position.set(0, H + ipe200.h + 0.30, 0);
    panelsGroup.rotation.x = -tilt;
    group.add(panelsGroup);

    const panelOffsetX = -((panelCols * panelLong + (panelCols - 1) * gap) / 2 - panelLong / 2);
    const panelOffsetZ = -((panelRows * panelShort + (panelRows - 1) * gap) / 2 - panelShort / 2);

    for (let r = 0; r < panelRows; r++) {
      for (let c = 0; c < panelCols; c++) {
        const x = panelOffsetX + c * (panelLong + gap);
        const z = panelOffsetZ + r * (panelShort + gap);

        const panel = new THREE.Mesh(
          new THREE.BoxGeometry(panelLong, 0.04, panelShort),
          panelMat
        );
        panel.position.set(x, 0, z);
        panelsGroup.add(panel);

        // Cellules photovoltaïques (12 × 6 sur chaque panneau, classique)
        const cellsX = 12, cellsZ = 6;
        const pts = [];
        for (let i = 1; i < cellsX; i++) {
          const lx = -panelLong / 2 + i * (panelLong / cellsX);
          pts.push(new THREE.Vector3(lx, 0.025, -panelShort / 2 + 0.02));
          pts.push(new THREE.Vector3(lx, 0.025,  panelShort / 2 - 0.02));
        }
        for (let j = 1; j < cellsZ; j++) {
          const lz = -panelShort / 2 + j * (panelShort / cellsZ);
          pts.push(new THREE.Vector3(-panelLong / 2 + 0.02, 0.025, lz));
          pts.push(new THREE.Vector3( panelLong / 2 - 0.02, 0.025, lz));
        }
        const lineGeo = new THREE.BufferGeometry().setFromPoints(pts);
        const lines = new THREE.LineSegments(lineGeo, cellLines);
        panel.add(lines);
      }
    }

    scene.add(group);

    // Sol — disque discret
    const ringGeo = new THREE.RingGeometry(11, 11.08, 96);
    const ringMat = new THREE.MeshBasicMaterial({ color: 0xb0a89e, transparent: true, opacity: 0.45, side: THREE.DoubleSide });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.rotation.x = -Math.PI / 2;
    scene.add(ring);

    // Grille de sol (parking)
    const grid = new THREE.GridHelper(20, 20, 0xc8bfa9, 0xc8bfa9);
    grid.material.opacity = 0.25;
    grid.material.transparent = true;
    scene.add(grid);

    // Marquage au sol — 2 rangées de places (de part et d'autre du poteau central)
    // Sur toute la longueur (15 m) : 6 places × 2 rangées = 12 places
    const parkLineMat = new THREE.MeshStandardMaterial({
      color: 0xefe6d4, roughness: 0.85, metalness: 0,
    });
    const parkSpaceLength = 5;    // 5 m (profondeur d'une place, axe Z)
    const parkSpaceWidth  = 2.5;  // 2.5 m (largeur d'une place, axe X)
    const numSpaces = 6;          // nb de places par rangée
    const lineThickness = 0.16;   // largeur du trait peint
    const lineHeight = 0.03;

    const totalParkX = numSpaces * parkSpaceWidth; // 15 m, = longueur ombrière

    // Séparateurs verticaux (axe Z) — 7 lignes par rangée
    for (let i = 0; i <= numSpaces; i++) {
      const x = -totalParkX / 2 + i * parkSpaceWidth;
      // rangée arrière (Z négatif)
      const lineBack = new THREE.Mesh(
        new THREE.BoxGeometry(lineThickness, lineHeight, parkSpaceLength),
        parkLineMat
      );
      lineBack.position.set(x, 0.015, -parkSpaceLength / 2);
      group.add(lineBack);
      // rangée avant (Z positif)
      const lineFront = new THREE.Mesh(
        new THREE.BoxGeometry(lineThickness, lineHeight, parkSpaceLength),
        parkLineMat
      );
      lineFront.position.set(x, 0.015, parkSpaceLength / 2);
      group.add(lineFront);
    }

    // Lignes d'arrêt aux deux extrémités (avant + arrière) — sur toute la largeur du parking
    [-parkSpaceLength, parkSpaceLength].forEach((z) => {
      const stop = new THREE.Mesh(
        new THREE.BoxGeometry(totalParkX + lineThickness, lineHeight, lineThickness),
        parkLineMat
      );
      stop.position.set(0, 0.015, z);
      group.add(stop);
    });

    let visible = false, frame = 0;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
    function animate() {
      frame = 0;
      if (!visible || document.hidden) return;
      if (!reduce.matches) group.rotation.y += 0.003;
      renderer.render(scene, camera);
      if (!reduce.matches) frame = requestAnimationFrame(animate);
    }
    const update = () => { if (frame) cancelAnimationFrame(frame); frame = 0; animate(); };
    new IntersectionObserver(entries => { visible = entries[0].isIntersecting; update(); }).observe(canvas);
    document.addEventListener('visibilitychange', update);
    reduce.addEventListener('change', update);

    function resize() {
      renderer.setSize(w(), h(), false);
      camera.aspect = w() / h();
      camera.updateProjectionMatrix();
      renderer.render(scene, camera);
    }
    window.addEventListener('resize', resize);
  }
