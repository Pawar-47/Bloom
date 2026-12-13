import React, { useEffect, useRef } from 'react';
import { soundManager } from '../audio/soundManager';
import {
  BloomboundSession,
  findEnclosedCells,
  getEffectiveMaxLoopSpan,
  isValidNextIntersection,
} from '../game/bloomboundEngine';
import { CellCoord, FlowerSpecies, GridIntersection } from '../types/game';

const SOIL_TEXTURE_SRC = '/src/assets/images/hd_soil_bed_texture_1797157735411.jpg';
const CEDAR_FRAME_SRC = '/src/assets/images/hd_cedar_wood_frame_1797157735759.jpg';

interface BotanicalParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  color: string;
  alpha: number;
  life: number;
  maxLife: number;
  rotation: number;
  rotSpeed: number;
  kind: 'PETAL' | 'POLLEN' | 'WATER' | 'GOLD_SPARKLE';
}

interface NectarShockwave {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  color: string;
  alpha: number;
  life: number;
  maxLife: number;
}

interface FlyingBee {
  startX: number;
  startY: number;
  targetX: number;
  targetY: number;
  curX: number;
  curY: number;
  progress: number;
  speed: number;
  curveOffset: number;
  targetCoord: CellCoord;
}

interface FloatingBanner {
  x: number;
  y: number;
  text: string;
  color: string;
  alpha: number;
  scale: number;
  life: number;
  maxLife: number;
  isJubilation?: boolean;
}

interface GardenBoardCanvasProps {
  session: BloomboundSession;
  disabled?: boolean;
  onPathChange: (path: GridIntersection[], isLoop: boolean, enclosed: CellCoord[]) => void;
  onSubmitLoop: (path: GridIntersection[]) => void;
  onTargetSelect?: (coord: CellCoord) => void;
  activeBoosterMode?: string | null;
}

export const GardenBoardCanvas: React.FC<GardenBoardCanvasProps> = ({
  session,
  disabled = false,
  onPathChange,
  onSubmitLoop,
  onTargetSelect,
  activeBoosterMode,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const soilImageRef = useRef<HTMLImageElement | null>(null);

  const pathRef = useRef<GridIntersection[]>([]);
  const isDraggingRef = useRef(false);

  const particlesRef = useRef<BotanicalParticle[]>([]);
  const shockwavesRef = useRef<NectarShockwave[]>([]);
  const flyingBeesRef = useRef<FlyingBee[]>([]);
  const bannersRef = useRef<FloatingBanner[]>([]);

  const bloomStatesRef = useRef<
    Map<string, { progress: number; scaleX: number; scaleY: number }>
  >(new Map());
  const screenShakeRef = useRef({ x: 0, y: 0, trauma: 0 });
  const animFrameRef = useRef<number | null>(null);
  const timeRef = useRef(0);

  // Preload HD Soil Texture safely with built-in Canvas gradient fallback
  useEffect(() => {
    const img = new Image();
    img.src = SOIL_TEXTURE_SRC;
    img.onload = () => {
      soilImageRef.current = img;
    };
  }, []);

  useEffect(() => {
    pathRef.current = session.activePath;
  }, [session.activePath]);

  useEffect(() => {
    const states = bloomStatesRef.current;
    for (let r = 0; r < session.level.rows; r++) {
      for (let c = 0; c < session.level.cols; c++) {
        const cell = session.board[r]?.[c];
        if (!cell) continue;
        const key = `${c},${r}`;
        const existing = states.get(key);
        if (cell.isBloomed) {
          if (!existing || existing.progress < 0.05) {
            states.set(key, { progress: 0.04, scaleX: 1.12, scaleY: 0.88 });
          }
        } else {
          states.set(key, { progress: 0, scaleX: 1.0, scaleY: 1.0 });
        }
      }
    }
  }, [session.board, session.level.rows, session.level.cols]);

  // Event Celebrations, Shockwaves, Flying Bees, Jubilation Banner & Screen Shake
  useEffect(() => {
    if (session.lastEvent && canvasRef.current) {
      const rect = canvasRef.current.getBoundingClientRect();
      const cellW = rect.width / session.level.cols;
      const cellH = rect.height / session.level.rows;
      const plotSize = Math.min(cellW, cellH);
      const event = session.lastEvent;

      const totalBloomed = event.newlyBloomed.length + (event.cascadeBloomed?.length ?? 0);
      screenShakeRef.current.trauma = Math.min(1.0, 0.2 + totalBloomed * 0.11);

      const allBloomed = [...event.newlyBloomed, ...(event.cascadeBloomed ?? [])];
      for (const coord of allBloomed) {
        const cx = (coord.col + 0.5) * cellW;
        const cy = (coord.row + 0.5) * cellH;
        const cell = session.board[coord.row]?.[coord.col];
        const species = cell?.species ?? 'PEONY';
        const color = getSpeciesPalette(species);

        shockwavesRef.current.push({
          x: cx,
          y: cy,
          radius: plotSize * 0.18,
          maxRadius: plotSize * 0.95,
          color: color.petal,
          alpha: 0.92,
          life: 0,
          maxLife: 28,
        });

        for (let i = 0; i < 14; i++) {
          const angle = Math.random() * Math.PI * 2;
          const speed = 2.2 + Math.random() * 4.8;
          particlesRef.current.push({
            x: cx,
            y: cy,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed - 1.6,
            radius: 4.5 + Math.random() * 4.5,
            color: i % 3 === 0 ? color.petalLight : color.petal,
            alpha: 1,
            life: 0,
            maxLife: 44 + Math.random() * 24,
            rotation: Math.random() * Math.PI * 2,
            rotSpeed: (Math.random() - 0.5) * 0.26,
            kind: 'PETAL',
          });
        }

        for (let i = 0; i < 10; i++) {
          const angle = Math.random() * Math.PI * 2;
          const speed = 1.2 + Math.random() * 3.2;
          particlesRef.current.push({
            x: cx,
            y: cy,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed - 1.3,
            radius: 2 + Math.random() * 2.2,
            color: '#FDE047',
            alpha: 1,
            life: 0,
            maxLife: 38 + Math.random() * 18,
            rotation: 0,
            rotSpeed: 0,
            kind: 'POLLEN',
          });
        }

        bannersRef.current.push({
          x: cx,
          y: cy - 10,
          text: '+160',
          color: '#FEF08A',
          alpha: 1,
          scale: 0.72,
          life: 0,
          maxLife: 38,
        });
      }

      if (event.beeFlightPaths && event.beeFlightPaths.length > 0) {
        for (const flight of event.beeFlightPaths) {
          const startX = (flight.from.col + 0.5) * cellW;
          const startY = (flight.from.row + 0.5) * cellH;
          const targetX = (flight.to.col + 0.5) * cellW;
          const targetY = (flight.to.row + 0.5) * cellH;

          flyingBeesRef.current.push({
            startX,
            startY,
            targetX,
            targetY,
            curX: startX,
            curY: startY,
            progress: 0,
            speed: 0.038,
            curveOffset: (Math.random() - 0.5) * plotSize * 1.5,
            targetCoord: flight.to,
          });
        }
      }

      if (event.waterSplashes && event.waterSplashes.length > 0) {
        for (const splash of event.waterSplashes) {
          const sx = (splash.col + 0.5) * cellW;
          const sy = (splash.row + 0.5) * cellH;
          shockwavesRef.current.push({
            x: sx,
            y: sy,
            radius: plotSize * 0.15,
            maxRadius: plotSize * 0.85,
            color: '#38BDF8',
            alpha: 0.88,
            life: 0,
            maxLife: 24,
          });
          for (let i = 0; i < 9; i++) {
            const angle = Math.random() * Math.PI * 2;
            const speed = 2 + Math.random() * 4;
            particlesRef.current.push({
              x: sx,
              y: sy,
              vx: Math.cos(angle) * speed,
              vy: Math.sin(angle) * speed - 1.2,
              radius: 2.8 + Math.random() * 2.2,
              color: '#BAE6FD',
              alpha: 1,
              life: 0,
              maxLife: 30,
              rotation: 0,
              rotSpeed: 0,
              kind: 'WATER',
            });
          }
        }
      }

      for (const syn of event.synergies) {
        const centerCoord = syn.affectedCoords[0] ?? {
          col: Math.floor(session.level.cols / 2),
          row: Math.floor(session.level.rows / 2),
        };
        const bx = Math.max(
          plotSize * 1.2,
          Math.min(rect.width - plotSize * 1.2, (centerCoord.col + 0.5) * cellW)
        );
        const by = (centerCoord.row + 0.5) * cellH;

        const comboText =
          event.comboMultiplier && event.comboMultiplier > 1
            ? `${syn.title} x${event.comboMultiplier}`
            : `${syn.title} +${syn.bonusPoints}`;

        bannersRef.current.push({
          x: bx,
          y: by - 22,
          text: comboText,
          color: '#FBBF24',
          alpha: 1,
          scale: 0.95,
          life: 0,
          maxLife: 60,
        });
      }

      if (event.jubilationWord) {
        bannersRef.current.push({
          x: rect.width * 0.5,
          y: rect.height * 0.45,
          text: event.jubilationWord,
          color: '#FFFBEB',
          alpha: 1,
          scale: 1.5,
          life: 0,
          maxLife: 72,
          isJubilation: true,
        });
      }
    }
  }, [session.lastEvent, session.level.cols, session.level.rows, session.board]);

  const getSpeciesPalette = (species: FlowerSpecies) => {
    switch (species) {
      case 'PEONY':
        return {
          petal: '#F43F5E',
          petalLight: '#FDA4AF',
          petalDark: '#9F1239',
          center: '#FDE047',
          anther: '#D97706',
          sepal: '#166534',
        };
      case 'SUNFLOWER':
        return {
          petal: '#F59E0B',
          petalLight: '#FEF08A',
          petalDark: '#B45309',
          center: '#451A03',
          anther: '#FEF08A',
          sepal: '#15803D',
        };
      case 'POPPY':
        return {
          petal: '#EF4444',
          petalLight: '#FCA5A5',
          petalDark: '#991B1B',
          center: '#0F172A',
          anther: '#312E81',
          sepal: '#14532D',
        };
      case 'ORCHID':
        return {
          petal: '#A855F7',
          petalLight: '#F3E8FF',
          petalDark: '#6B21A8',
          center: '#F59E0B',
          anther: '#FEF08A',
          sepal: '#166534',
        };
      case 'BLUEBELL':
        return {
          petal: '#38BDF8',
          petalLight: '#E0F2FE',
          petalDark: '#0369A1',
          center: '#FFFFFF',
          anther: '#BAE6FD',
          sepal: '#15803D',
        };
      case 'CLOVER':
        return {
          petal: '#10B981',
          petalLight: '#A7F3D0',
          petalDark: '#047857',
          center: '#F472B6',
          anther: '#FDF2F8',
          sepal: '#064E3B',
        };
      case 'PRISMATIC_LOTUS':
      default:
        return {
          petal: '#EC4899',
          petalLight: '#FCE7F3',
          petalDark: '#831843',
          center: '#FDE047',
          anther: '#93C5FD',
          sepal: '#059669',
        };
    }
  };

  const getNearestIntersection = (e: React.PointerEvent<HTMLCanvasElement>): GridIntersection | null => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    const px = e.clientX - rect.left;
    const py = e.clientY - rect.top;

    const cols = session.level.cols;
    const rows = session.level.rows;
    const cellW = rect.width / cols;
    const cellH = rect.height / rows;
    const plotSize = Math.min(cellW, cellH);

    const ix = Math.round(px / cellW);
    const iy = Math.round(py / cellH);

    if (ix >= 0 && ix <= cols && iy >= 0 && iy <= rows) {
      const dx = px - ix * cellW;
      const dy = py - iy * cellH;
      if (Math.hypot(dx, dy) <= plotSize * 0.5) {
        return { x: ix, y: iy };
      }
    }
    return null;
  };

  const getCellAtPointer = (e: React.PointerEvent<HTMLCanvasElement>): CellCoord | null => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    const px = e.clientX - rect.left;
    const py = e.clientY - rect.top;
    const cellW = rect.width / session.level.cols;
    const cellH = rect.height / session.level.rows;
    const col = Math.floor(px / cellW);
    const row = Math.floor(py / cellH);
    if (col >= 0 && col < session.level.cols && row >= 0 && row < session.level.rows) {
      return { col, row };
    }
    return null;
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (disabled || session.status !== 'PLAYING') return;

    if (activeBoosterMode) {
      const cell = getCellAtPointer(e);
      if (cell) onTargetSelect?.(cell);
      return;
    }

    const inter = getNearestIntersection(e);
    if (!inter) return;

    isDraggingRef.current = true;
    (e.target as HTMLElement).setPointerCapture(e.pointerId);

    pathRef.current = [inter];
    soundManager.playStartVine();
    soundManager.playDrawSegment(0);
    onPathChange([inter], false, []);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDraggingRef.current || disabled) return;
    const inter = getNearestIntersection(e);
    if (!inter) return;

    const cur = pathRef.current;
    if (cur.length === 0) return;

    const last = cur[cur.length - 1];
    if (inter.x === last.x && inter.y === last.y) return;

    if (cur.length >= 2) {
      const prev = cur[cur.length - 2];
      if (inter.x === prev.x && inter.y === prev.y) {
        const nextPath = cur.slice(0, -1);
        pathRef.current = nextPath;
        soundManager.playDrawSegment(nextPath.length - 1);
        onPathChange(nextPath, false, []);
        return;
      }
    }

    const remainingSpan = getEffectiveMaxLoopSpan(session) - (cur.length - 1);
    const validation = isValidNextIntersection(
      cur,
      inter,
      session.level.cols,
      session.level.rows,
      remainingSpan
    );

    if (validation.valid) {
      const nextPath = [...cur, inter];
      pathRef.current = nextPath;

      if (validation.isClosingLoop) {
        soundManager.playCloseLoop();
        const enclosed = findEnclosedCells(session.level.cols, session.level.rows, nextPath);
        onPathChange(nextPath, true, enclosed);
      } else {
        soundManager.playDrawSegment(nextPath.length - 1);
        onPathChange(nextPath, false, []);
      }
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDraggingRef.current) return;
    isDraggingRef.current = false;
    try {
      (e.target as HTMLElement).releasePointerCapture(e.pointerId);
    } catch {
      // Ignore
    }

    const finalPath = pathRef.current;
    if (session.isClosedLoop && finalPath.length >= 4) {
      onSubmitLoop(finalPath);
    } else {
      if (finalPath.length > 1) {
        soundManager.playInvalidPath();
      }
      onPathChange([], false, []);
    }
    pathRef.current = [];
  };

  const handlePointerCancel = () => {
    isDraggingRef.current = false;
    pathRef.current = [];
    onPathChange([], false, []);
  };

  // =========================================================================
  // HD BOTANICAL RENDERING LOOP
  // =========================================================================
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const render = () => {
      timeRef.current += 0.035;
      const t = timeRef.current;
      const pulse = Math.sin(t);

      const dpr = window.devicePixelRatio || 1;
      const width = canvas.clientWidth;
      const height = canvas.clientHeight;

      if (canvas.width !== width * dpr || canvas.height !== height * dpr) {
        canvas.width = width * dpr;
        canvas.height = height * dpr;
      }

      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.clearRect(0, 0, width, height);

      const shake = screenShakeRef.current;
      if (shake.trauma > 0) {
        const angle = Math.random() * Math.PI * 2;
        const mag = shake.trauma * 7.5;
        shake.x = Math.cos(angle) * mag;
        shake.y = Math.sin(angle) * mag;
        shake.trauma = Math.max(0, shake.trauma - 0.05);
        ctx.translate(shake.x, shake.y);
      }

      const cols = session.level.cols;
      const rows = session.level.rows;
      const cellW = width / cols;
      const cellH = height / rows;
      const plotSize = Math.min(cellW, cellH);

      const bloomMap = bloomStatesRef.current;
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const key = `${c},${r}`;
          const st = bloomMap.get(key);
          if (!st) continue;
          const cell = session.board[r]?.[c];
          if (cell?.isBloomed) {
            if (st.progress < 1.0) {
              st.progress = Math.min(1.0, st.progress + 0.038);
              if (st.progress < 0.22) {
                st.scaleX = 1.12;
                st.scaleY = 0.88;
              } else if (st.progress < 0.65) {
                const u = (st.progress - 0.22) / 0.43;
                st.scaleX = 1.12 + (1.28 - 1.12) * u;
                st.scaleY = 0.88 + (1.28 - 0.88) * u;
              } else {
                const u = (st.progress - 0.65) / 0.35;
                st.scaleX = 1.28 + (1.0 - 1.28) * u;
                st.scaleY = 1.28 + (1.0 - 1.28) * u;
              }
            } else {
              st.scaleX = 1.0;
              st.scaleY = 1.0;
            }
          }
        }
      }

      // 1. Biome Garden Bed + Raised 3D Sculpted Flower Pots
      drawHDSoilPlanterBed(
        ctx,
        cols,
        rows,
        cellW,
        cellH,
        plotSize,
        session.level.world,
        session.level.id,
        t
      );

      // 2. Solar Meadow Highlight + Solar Surge Preview on external matching neighbors
      if (session.isClosedLoop && session.enclosedCells.length > 0) {
        drawEnclosedSolarMeadow(ctx, session, cellW, cellH, t);
      }

      // 3. Handcrafted Biome Trellis Lattice & Brass/Gold Grommets
      drawCedarTrellisLattice(ctx, cols, rows, cellW, cellH, session.level.world);

      // 4. Organic Curved & Braided Living Botanical Vine Path
      const path = pathRef.current;
      if (path.length > 1) {
        drawOrganicLivingVine(
          ctx,
          path,
          cellW,
          cellH,
          plotSize,
          session.isClosedLoop,
          t,
          getEffectiveMaxLoopSpan(session),
          cols
        );
      }

      // 5. Botanical Entities (Rocks, Brambles, Dewdrops, Bees, Buds & Unfurling Flowers)
      const enclosedSet = new Set(session.enclosedCells.map((c) => `${c.col},${c.row}`));

      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const cell = session.board[r]?.[c];
          if (!cell) continue;

          const cx = (c + 0.5) * cellW;
          const cy = (r + 0.5) * cellH;
          const isEnclosed = enclosedSet.has(`${c},${r}`);
          const bloomState = bloomStatesRef.current.get(`${c},${r}`) ?? {
            progress: cell.isBloomed ? 1.0 : 0.0,
            scaleX: 1.0,
            scaleY: 1.0,
          };

          ctx.save();
          ctx.translate(cx, cy);

          const sway =
            cell.kind === 'ROCK'
              ? 0
              : Math.sin(t * 1.25 + c * 0.85 + r * 0.65) * 0.036;
          ctx.rotate(sway);
          ctx.scale(bloomState.scaleX, bloomState.scaleY);

          if (isEnclosed) {
            const encGlow = 1.0 + Math.sin(t * 4.2) * 0.04;
            ctx.scale(encGlow, encGlow);
          }

          switch (cell.kind) {
            case 'ROCK':
              drawCraggyGardenBoulder(ctx, plotSize * 0.43, c * 7 + r * 13);
              break;
            case 'BRAMBLE':
              drawThornyBramble(ctx, plotSize * 0.44, cell.hp, t);
              break;
            case 'DEWDROP':
              drawLiquidCrystalDewdrop(ctx, plotSize * 0.44, pulse, t);
              break;
            case 'POLLINATOR':
              draw3DBumblebee(ctx, plotSize * 0.41, t);
              break;
            case 'FLOWER':
            default:
              drawVolumetricFlower(
                ctx,
                cell.species,
                plotSize * 0.45,
                bloomState.progress,
                pulse,
                t,
                !cell.isBloomed ? (cell.armor ?? 0) : 0
              );
              break;
          }

          ctx.restore();
        }
      }

      // 6. Ambient Biome Motes & Celebration Effects Layer
      drawBiomeAmbientMotes(ctx, width, height, session.level.world, t);
      updateAndDrawFlyingBees(ctx, plotSize);
      updateAndDrawShockwaves(ctx);
      updateAndDrawParticles(ctx);
      updateAndDrawBanners(ctx);

      ctx.restore();
      animFrameRef.current = requestAnimationFrame(render);
    };

    animFrameRef.current = requestAnimationFrame(render);

    return () => {
      if (animFrameRef.current !== null) {
        cancelAnimationFrame(animFrameRef.current);
      }
    };
  }, [session]);

  const getWorldBiomePalette = (world: number, levelId: number) => {
    const shadeShift = (levelId % 3) * 0.05;
    switch (world) {
      case 2: // Golden Terraces - Mediterranean Sandstone
        return {
          bedTop: '#4B3619',
          bedMid: '#5E441F',
          bedBot: '#3C2A12',
          potRimTop: '#E4AC59',
          potRimBot: '#B4792B',
          potEdge: '#6E4511',
          soilCenter: shadeShift > 0.04 ? '#6A4728' : '#5E3D21',
          soilMid: '#442A15',
          soilDark: '#26160A',
          trellisDark: '#6A461C',
          trellisLight: '#C58A3E',
          studAccent: '#FDE047',
          accentMoss: '#84A93C',
          isPond: false,
          isCrystal: false,
        };
      case 3: // Crimson Fields - Glazed Terracotta-Mahogany
        return {
          bedTop: '#3E1E1D',
          bedMid: '#4E2624',
          bedBot: '#2D1414',
          potRimTop: '#C96356',
          potRimBot: '#8D352B',
          potEdge: '#521A14',
          soilCenter: shadeShift > 0.04 ? '#583024' : '#4C281E',
          soilMid: '#371C15',
          soilDark: '#1E0D09',
          trellisDark: '#5D2921',
          trellisLight: '#A85749',
          studAccent: '#FDA4AF',
          accentMoss: '#6F9F46',
          isPond: false,
          isCrystal: false,
        };
      case 4: // Lotus Pond - Celadon Jade Stone over Lagoon Water
        return {
          bedTop: '#0F363B',
          bedMid: '#13444A',
          bedBot: '#092328',
          potRimTop: '#56A998',
          potRimBot: '#2A7164',
          potEdge: '#15443C',
          soilCenter: shadeShift > 0.04 ? '#4E4132' : '#45382B',
          soilMid: '#31281E',
          soilDark: '#1A150F',
          trellisDark: '#1D544D',
          trellisLight: '#59A699',
          studAccent: '#7DD3FC',
          accentMoss: '#34D399',
          isPond: true,
          isCrystal: false,
        };
      case 5: // Crystal Conservatory - Gilded Emerald Glasshouse
        return {
          bedTop: '#162C34',
          bedMid: '#1D3942',
          bedBot: '#0E1D24',
          potRimTop: '#4DA67B',
          potRimBot: '#25694B',
          potEdge: '#E5AF41',
          soilCenter: shadeShift > 0.04 ? '#463A48' : '#3C323F',
          soilMid: '#2B232D',
          soilDark: '#18131A',
          trellisDark: '#23594A',
          trellisLight: '#EAB34B',
          studAccent: '#FEF08A',
          accentMoss: '#A7F3D0',
          isPond: false,
          isCrystal: true,
        };
      case 1: // Sakura Glen - Classic Warm Terracotta Clay Pots
      default:
        return {
          bedTop: '#442B1B',
          bedMid: '#523421',
          bedBot: '#3A2315',
          potRimTop: '#CF7A4E',
          potRimBot: '#9B4C27',
          potEdge: '#5D2811',
          soilCenter: shadeShift > 0.04 ? '#69452C' : '#5D3C25',
          soilMid: '#422818',
          soilDark: '#25140A',
          trellisDark: '#6E4120',
          trellisLight: '#A86B3B',
          studAccent: '#F9A8D4',
          accentMoss: '#5F9E47',
          isPond: false,
          isCrystal: false,
        };
    }
  };

  // =========================================================================
  // 1. BIOME GARDEN BED + 3D SCULPTED FLOWER POTS
  // =========================================================================
  const drawHDSoilPlanterBed = (
    ctx: CanvasRenderingContext2D,
    cols: number,
    rows: number,
    cellW: number,
    cellH: number,
    plotSize: number,
    world: number,
    levelId: number,
    t: number
  ) => {
    const totalW = cols * cellW;
    const totalH = rows * cellH;
    const pal = getWorldBiomePalette(world, levelId);

    // Base bed gradient
    const loamGrad = ctx.createLinearGradient(0, 0, totalW, totalH);
    loamGrad.addColorStop(0, pal.bedTop);
    loamGrad.addColorStop(0.5, pal.bedMid);
    loamGrad.addColorStop(1, pal.bedBot);
    ctx.fillStyle = loamGrad;
    ctx.fillRect(0, 0, totalW, totalH);

    // Composite HD photo-painterly garden soil texture when loaded (tinted gently on pond/crystal)
    const soilImg = soilImageRef.current;
    if (soilImg && soilImg.complete && soilImg.naturalWidth > 0) {
      ctx.save();
      ctx.globalAlpha = pal.isPond ? 0.22 : pal.isCrystal ? 0.3 : 0.62;
      ctx.drawImage(soilImg, 0, 0, totalW, totalH);
      ctx.restore();
    }

    // Animated Lagoon Ripples for World 4 (Lotus Pond)
    if (pal.isPond) {
      ctx.save();
      ctx.strokeStyle = 'rgba(125, 211, 252, 0.16)';
      ctx.lineWidth = 1.4;
      for (let w = 0; w < 4; w++) {
        const rx = ((w * 0.27 + 0.12) * totalW + Math.sin(t * 0.5 + w) * 14);
        const ry = ((w * 0.22 + 0.18) * totalH + Math.cos(t * 0.4 + w) * 10);
        const rr = ((t * 14 + w * 22) % 44) + 10;
        ctx.beginPath();
        ctx.ellipse(rx, ry, rr, rr * 0.55, 0, 0, Math.PI * 2);
        ctx.globalAlpha = Math.max(0, 0.35 - rr / 130);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Sculpted 3D Raised Flower Pots filling every grid cell!
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const x = c * cellW;
        const y = r * cellH;
        const pad = 3.5;
        const potW = cellW - pad * 2;
        const potH = cellH - pad * 2;
        const radius = Math.min(16, plotSize * 0.24);
        const innerPad = pad + Math.max(4.5, plotSize * 0.085);
        const innerW = cellW - innerPad * 2;
        const innerH = cellH - innerPad * 2;
        const innerR = Math.max(6, radius - 4);

        ctx.save();

        // 1. Pot outer drop shadow onto bed
        ctx.beginPath();
        ctx.roundRect(x + pad + 1.5, y + pad + 3, potW, potH, radius);
        ctx.fillStyle = 'rgba(6, 8, 5, 0.52)';
        ctx.fill();

        // 2. Sculpted 3D Beveled Flower Pot Rim (Terracotta / Sandstone / Crimson / Jade / Gilded)
        ctx.beginPath();
        ctx.roundRect(x + pad, y + pad, potW, potH, radius);
        const rimGrad = ctx.createLinearGradient(x + pad, y + pad, x + pad, y + pad + potH);
        rimGrad.addColorStop(0, pal.potRimTop);
        rimGrad.addColorStop(0.55, pal.potRimBot);
        rimGrad.addColorStop(1, pal.potEdge);
        ctx.fillStyle = rimGrad;
        ctx.fill();

        // Crisp upper specular pot lip highlight
        ctx.lineWidth = pal.isCrystal ? 1.8 : 1.3;
        ctx.strokeStyle = pal.isCrystal ? 'rgba(253, 224, 71, 0.85)' : 'rgba(255, 245, 225, 0.42)';
        ctx.stroke();

        // 3. Recessed Potting Soil Basin inside the Pot
        ctx.beginPath();
        ctx.roundRect(x + innerPad, y + innerPad, innerW, innerH, innerR);
        const moundGrad = ctx.createRadialGradient(
          x + cellW * 0.45,
          y + cellH * 0.42,
          innerW * 0.06,
          x + cellW * 0.5,
          y + cellH * 0.5,
          Math.max(innerW, innerH) * 0.65
        );
        moundGrad.addColorStop(0, pal.soilCenter);
        moundGrad.addColorStop(0.68, pal.soilMid);
        moundGrad.addColorStop(1, pal.soilDark);
        ctx.fillStyle = moundGrad;
        ctx.fill();

        // Inner pot wall shadow ring
        ctx.lineWidth = 2.0;
        ctx.strokeStyle = 'rgba(14, 8, 4, 0.72)';
        ctx.stroke();

        // Subtle curved potting soil furrows
        ctx.strokeStyle = 'rgba(20, 10, 5, 0.35)';
        ctx.lineWidth = 1.2;
        for (let f = -1; f <= 1; f++) {
          const fy = y + cellH * 0.54 + f * (innerH * 0.18);
          ctx.beginPath();
          ctx.moveTo(x + innerPad + 6, fy);
          ctx.quadraticCurveTo(x + cellW * 0.5, fy + 3, x + cellW - innerPad - 6, fy);
          ctx.stroke();
        }

        // Per-level & per-pot decorative rim detail (moss tuft / corner pebble / crystal glint)
        if ((c + r + levelId) % 3 === 0) {
          ctx.beginPath();
          ctx.arc(x + cellW - innerPad - 4, y + innerPad + 4, 2.8, 0, Math.PI * 2);
          ctx.fillStyle = pal.accentMoss;
          ctx.fill();
        }
        if ((c * 3 + r + levelId) % 4 === 1) {
          ctx.beginPath();
          ctx.arc(x + innerPad + 5, y + cellH - innerPad - 4, 2.2, 0, Math.PI * 2);
          ctx.fillStyle = 'rgba(255, 245, 220, 0.25)';
          ctx.fill();
        }

        ctx.restore();
      }
    }

    // Dappled Canopy Sunbeams / Conservatory Skylight Caustics
    ctx.save();
    const sunWave = Math.sin(t * 0.65) * plotSize * 0.45;
    const caustic = ctx.createRadialGradient(
      totalW * 0.35 + sunWave,
      totalH * 0.25,
      totalW * 0.08,
      totalW * 0.5,
      totalH * 0.5,
      Math.max(totalW, totalH) * 0.85
    );
    if (pal.isCrystal) {
      caustic.addColorStop(0, 'rgba(224, 242, 254, 0.2)');
      caustic.addColorStop(0.5, 'rgba(196, 181, 253, 0.08)');
      caustic.addColorStop(1, 'rgba(0, 0, 0, 0)');
    } else if (pal.isPond) {
      caustic.addColorStop(0, 'rgba(186, 230, 253, 0.16)');
      caustic.addColorStop(0.5, 'rgba(45, 212, 191, 0.06)');
      caustic.addColorStop(1, 'rgba(0, 0, 0, 0)');
    } else {
      caustic.addColorStop(0, 'rgba(254, 243, 199, 0.16)');
      caustic.addColorStop(0.5, 'rgba(251, 191, 36, 0.06)');
      caustic.addColorStop(1, 'rgba(0, 0, 0, 0)');
    }
    ctx.fillStyle = caustic;
    ctx.fillRect(0, 0, totalW, totalH);
    ctx.restore();
  };

  // =========================================================================
  // 2. ENCLOSED SOLAR MEADOW + SURGE PREVIEW
  // =========================================================================
  const drawEnclosedSolarMeadow = (
    ctx: CanvasRenderingContext2D,
    currentSession: BloomboundSession,
    cellW: number,
    cellH: number,
    t: number
  ) => {
    const enclosed = currentSession.enclosedCells;
    const enclosedSet = new Set(enclosed.map((pt) => `${pt.col},${pt.row}`));

    const speciesCounts = new Map<FlowerSpecies, number>();
    for (const c of enclosed) {
      const cell = currentSession.board[c.row]?.[c.col];
      if (cell?.kind === 'FLOWER') {
        speciesCounts.set(cell.species, (speciesCounts.get(cell.species) ?? 0) + 1);
      }
    }

    ctx.save();
    for (const cell of enclosed) {
      const x = cell.col * cellW;
      const y = cell.row * cellH;
      const pad = 4;

      ctx.beginPath();
      ctx.roundRect(x + pad, y + pad, cellW - pad * 2, cellH - pad * 2, 13);

      const wave = Math.sin(t * 3.5 + cell.col * 0.6 + cell.row * 0.6) * 0.06;
      const sunGrad = ctx.createRadialGradient(
        x + cellW * 0.5,
        y + cellH * 0.5,
        Math.min(cellW, cellH) * 0.15,
        x + cellW * 0.5,
        y + cellH * 0.5,
        Math.max(cellW, cellH) * 0.68
      );
      sunGrad.addColorStop(0, `rgba(254, 240, 138, ${0.44 + wave})`);
      sunGrad.addColorStop(0.65, `rgba(245, 158, 11, ${0.28 + wave * 0.6})`);
      sunGrad.addColorStop(1, 'rgba(217, 119, 6, 0.08)');
      ctx.fillStyle = sunGrad;
      ctx.fill();

      ctx.strokeStyle = `rgba(253, 224, 71, ${0.6 + wave})`;
      ctx.lineWidth = 2.2;
      ctx.stroke();
    }

    // Highlight outside neighbors that will Solar Surge on release!
    for (const [sp, count] of speciesCounts.entries()) {
      if (count < 3 || sp === 'PRISMATIC_LOTUS') continue;
      for (const enc of enclosed) {
        for (let dr = -1; dr <= 1; dr++) {
          for (let dc = -1; dc <= 1; dc++) {
            const nr = enc.row + dr;
            const nc = enc.col + dc;
            if (enclosedSet.has(`${nc},${nr}`)) continue;
            const cand = currentSession.board[nr]?.[nc];
            if (cand && cand.kind === 'FLOWER' && cand.species === sp && !cand.isBloomed) {
              const nx = nc * cellW;
              const ny = nr * cellH;
              ctx.beginPath();
              ctx.roundRect(nx + 5, ny + 5, cellW - 10, cellH - 10, 12);
              ctx.strokeStyle = `rgba(253, 224, 71, ${0.55 + Math.sin(t * 6) * 0.25})`;
              ctx.lineWidth = 2.4;
              ctx.setLineDash([5, 4]);
              ctx.stroke();
              ctx.setLineDash([]);
            }
          }
        }
      }
    }
    ctx.restore();
  };

  // =========================================================================
  // 3. BIOME TRELLIS LATTICE & BRASS GROMMET STUDS
  // =========================================================================
  const drawCedarTrellisLattice = (
    ctx: CanvasRenderingContext2D,
    cols: number,
    rows: number,
    cellW: number,
    cellH: number,
    world: number
  ) => {
    const totalW = cols * cellW;
    const totalH = rows * cellH;
    const pal = getWorldBiomePalette(world, 1);

    ctx.save();

    ctx.strokeStyle = 'rgba(8, 4, 2, 0.58)';
    ctx.lineWidth = 6.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    for (let r = 0; r <= rows; r++) {
      ctx.moveTo(0, r * cellH + 2);
      ctx.lineTo(totalW, r * cellH + 2);
    }
    for (let c = 0; c <= cols; c++) {
      ctx.moveTo(c * cellW + 2, 0);
      ctx.lineTo(c * cellW + 2, totalH);
    }
    ctx.stroke();

    ctx.strokeStyle = pal.trellisDark;
    ctx.lineWidth = 4.6;
    ctx.beginPath();
    for (let r = 0; r <= rows; r++) {
      ctx.moveTo(0, r * cellH);
      ctx.lineTo(totalW, r * cellH);
    }
    for (let c = 0; c <= cols; c++) {
      ctx.moveTo(c * cellW, 0);
      ctx.lineTo(c * cellW, totalH);
    }
    ctx.stroke();

    ctx.strokeStyle = pal.trellisLight;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    for (let r = 0; r <= rows; r++) {
      ctx.moveTo(0, r * cellH - 1.2);
      ctx.lineTo(totalW, r * cellH - 1.2);
    }
    for (let c = 0; c <= cols; c++) {
      ctx.moveTo(c * cellW - 1.2, 0);
      ctx.lineTo(c * cellW - 1.2, totalH);
    }
    ctx.stroke();

    for (let r = 0; r <= rows; r++) {
      for (let c = 0; c <= cols; c++) {
        const sx = c * cellW;
        const sy = r * cellH;

        ctx.beginPath();
        ctx.arc(sx + 1.2, sy + 1.2, 4.4, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(0,0,0,0.48)';
        ctx.fill();

        const brass = ctx.createRadialGradient(sx - 1, sy - 1, 0.5, sx, sy, 4.2);
        brass.addColorStop(0, '#FFFBEB');
        brass.addColorStop(0.45, pal.studAccent);
        brass.addColorStop(1, '#5A3210');
        ctx.beginPath();
        ctx.arc(sx, sy, 4.2, 0, Math.PI * 2);
        ctx.fillStyle = brass;
        ctx.fill();

        ctx.strokeStyle = '#3B1B05';
        ctx.lineWidth = 0.8;
        ctx.stroke();
      }
    }

    ctx.restore();
  };

  // =========================================================================
  // 4. ORGANIC CURVED & BRAIDED LIVING VINE
  // =========================================================================
  const drawOrganicLivingVine = (
    ctx: CanvasRenderingContext2D,
    path: GridIntersection[],
    cellW: number,
    cellH: number,
    plotSize: number,
    isLoop: boolean,
    t: number,
    maxSpan: number,
    cols: number
  ) => {
    if (path.length < 2) return;

    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    // Sample rounded quadratic path around every trellis corner (no boxy 90° angles!)
    const pts = path.map((p) => ({ x: p.x * cellW, y: p.y * cellH }));
    const roundedSamples: { x: number; y: number; prog: number }[] = [];
    const cornerR = plotSize * 0.28;

    const addLineSamples = (ax: number, ay: number, bx: number, by: number, steps: number, startP: number, endP: number) => {
      for (let s = 0; s < steps; s++) {
        const u = s / steps;
        roundedSamples.push({
          x: ax + (bx - ax) * u,
          y: ay + (by - ay) * u,
          prog: startP + (endP - startP) * u,
        });
      }
    };

    const addQuadSamples = (
      ax: number,
      ay: number,
      cx: number,
      cy: number,
      bx: number,
      by: number,
      steps: number,
      startP: number,
      endP: number
    ) => {
      for (let s = 0; s < steps; s++) {
        const u = s / steps;
        const inv = 1 - u;
        roundedSamples.push({
          x: inv * inv * ax + 2 * inv * u * cx + u * u * bx,
          y: inv * inv * ay + 2 * inv * u * cy + u * u * by,
          prog: startP + (endP - startP) * u,
        });
      }
    };

    let cursorX = pts[0].x;
    let cursorY = pts[0].y;
    const n = pts.length;

    for (let i = 1; i < n; i++) {
      const pCurr = pts[i];
      const pNext = i < n - 1 ? pts[i + 1] : null;
      const segStartP = (i - 1) / (n - 1);
      const segEndP = i / (n - 1);

      if (pNext) {
        const dx1 = pCurr.x - pts[i - 1].x;
        const dy1 = pCurr.y - pts[i - 1].y;
        const len1 = Math.hypot(dx1, dy1) || 1;
        const ux1 = dx1 / len1;
        const uy1 = dy1 / len1;

        const dx2 = pNext.x - pCurr.x;
        const dy2 = pNext.y - pCurr.y;
        const len2 = Math.hypot(dx2, dy2) || 1;
        const ux2 = dx2 / len2;
        const uy2 = dy2 / len2;

        const isCorner = Math.abs(ux1 - ux2) > 0.05 || Math.abs(uy1 - uy2) > 0.05;
        if (isCorner) {
          const entryX = pCurr.x - ux1 * cornerR;
          const entryY = pCurr.y - uy1 * cornerR;
          const exitX = pCurr.x + ux2 * cornerR;
          const exitY = pCurr.y + uy2 * cornerR;

          addLineSamples(cursorX, cursorY, entryX, entryY, 7, segStartP, segStartP + (segEndP - segStartP) * 0.7);
          addQuadSamples(entryX, entryY, pCurr.x, pCurr.y, exitX, exitY, 7, segStartP + (segEndP - segStartP) * 0.7, segEndP);
          cursorX = exitX;
          cursorY = exitY;
        } else {
          addLineSamples(cursorX, cursorY, pCurr.x, pCurr.y, 10, segStartP, segEndP);
          cursorX = pCurr.x;
          cursorY = pCurr.y;
        }
      } else {
        addLineSamples(cursorX, cursorY, pCurr.x, pCurr.y, 10, segStartP, segEndP);
      }
    }
    roundedSamples.push({ x: pts[n - 1].x, y: pts[n - 1].y, prog: 1.0 });

    const buildPolyline = (offset = 0) => {
      ctx.beginPath();
      ctx.moveTo(roundedSamples[0].x + offset, roundedSamples[0].y + offset);
      for (let i = 1; i < roundedSamples.length; i++) {
        ctx.lineTo(roundedSamples[i].x + offset, roundedSamples[i].y + offset);
      }
    };

    // 1. Soft Soil Cast Shadow
    buildPolyline(3.5);
    ctx.strokeStyle = 'rgba(10, 18, 9, 0.56)';
    ctx.lineWidth = isLoop ? 15 : 13;
    ctx.stroke();

    // 2. Solar / Emerald Aura
    buildPolyline(0);
    ctx.strokeStyle = isLoop
      ? `rgba(245, 180, 40, ${0.46 + Math.sin(t * 4.5) * 0.14})`
      : 'rgba(56, 178, 86, 0.32)';
    ctx.lineWidth = 18;
    ctx.stroke();

    // 3. Woody Fibrous Primary Stem (tapers gracefully from root to sprout tip)
    for (let i = 0; i < roundedSamples.length - 1; i++) {
      const a = roundedSamples[i];
      const b = roundedSamples[i + 1];
      const taper = 1.0 - a.prog * 0.42;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.strokeStyle = isLoop ? '#8E4B10' : '#184A24';
      ctx.lineWidth = (isLoop ? 11.5 : 9.8) * taper;
      ctx.stroke();
    }

    // 4. Braided Twin-Strand Botanical Coil (sinusoidal weave over primary stem)
    ctx.beginPath();
    for (let i = 0; i < roundedSamples.length; i++) {
      const curr = roundedSamples[i];
      const next = roundedSamples[Math.min(roundedSamples.length - 1, i + 1)];
      const prev = roundedSamples[Math.max(0, i - 1)];
      const tx = next.x - prev.x;
      const ty = next.y - prev.y;
      const len = Math.hypot(tx, ty) || 1;
      const nx = -ty / len;
      const ny = tx / len;
      const coil = Math.sin(i * 0.42 - t * 2.2) * 3.0 * (1.0 - curr.prog * 0.35);
      const px = curr.x + nx * coil;
      const py = curr.y + ny * coil;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.strokeStyle = isLoop ? '#F5B841' : '#52B459';
    ctx.lineWidth = 3.6;
    ctx.stroke();

    // 5. Flowing Sap Pearls traveling toward growth tip
    const pulseOffset = (t * 0.45) % 1;
    for (let k = 0; k < 5; k++) {
      const targetProg = (pulseOffset + k * 0.2) % 1;
      const idx = Math.min(
        roundedSamples.length - 1,
        Math.floor(targetProg * (roundedSamples.length - 1))
      );
      const sp = roundedSamples[idx];
      ctx.beginPath();
      ctx.arc(sp.x, sp.y, 2.3, 0, Math.PI * 2);
      ctx.fillStyle = isLoop ? '#FEF9C3' : '#DCFCE7';
      ctx.fill();
    }

    // 6. Veined Leaflets, Coiling Tendrils & Loop Jasmine Florets
    for (let i = 0; i < roundedSamples.length - 10; i += 9) {
      const a = roundedSamples[i];
      const b = roundedSamples[Math.min(roundedSamples.length - 1, i + 3)];
      const angle = Math.atan2(b.y - a.y, b.x - a.x);
      const side = (i / 9) % 2 === 0 ? 1 : -1;

      drawBotanicalLeaflet(
        ctx,
        a.x + Math.sin(angle) * side * 3.5,
        a.y - Math.cos(angle) * side * 3.5,
        angle + side * Math.PI * 0.42,
        13.5 * (1 - a.prog * 0.22)
      );

      // Opposite curling tendril
      if ((i / 9) % 2 === 1) {
        drawCurlingTendril(
          ctx,
          a.x - Math.sin(angle) * side * 3.5,
          a.y + Math.cos(angle) * side * 3.5,
          angle - side * Math.PI * 0.5
        );
      }

      // Blooming cream-gold jasmine florets along closed loop!
      if (isLoop && (i / 9) % 2 === 0) {
        drawTinyVineBlossom(ctx, a.x, a.y, t + i);
      }
    }

    // 7. Apical Sprout Tip + Reach Badge
    const tip = roundedSamples[roundedSamples.length - 1];
    drawApicalGrowthTip(ctx, tip.x, tip.y, isLoop, t);

    const usedEdges = path.length - 1;
    const badgeLabel = isLoop ? 'Ready' : `${usedEdges}/${maxSpan}`;
    ctx.save();
    ctx.font = '700 10px "Plus Jakarta Sans", system-ui, sans-serif';
    const bw = ctx.measureText(badgeLabel).width + 12;
    const bx = Math.max(bw * 0.5 + 4, Math.min(cellW * cols - bw * 0.5 - 4, tip.x));
    const by = tip.y > 26 ? tip.y - 19 : tip.y + 20;
    ctx.beginPath();
    ctx.roundRect(bx - bw / 2, by - 8.5, bw, 17, 6);
    ctx.fillStyle = isLoop ? '#D9941E' : usedEdges >= maxSpan - 1 ? '#B45309' : '#234C2E';
    ctx.fill();
    ctx.strokeStyle = '#F6EFE2';
    ctx.lineWidth = 1.1;
    ctx.stroke();
    ctx.fillStyle = '#FAF5E9';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(badgeLabel, bx, by + 0.5);
    ctx.restore();

    ctx.restore();
  };

  const drawBiomeAmbientMotes = (
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    world: number,
    t: number
  ) => {
    ctx.save();
    const count = 8;
    for (let i = 0; i < count; i++) {
      const seed = i * 1.71;
      const px = ((seed * 197 + t * (12 + (i % 3) * 4)) % (width + 24)) - 12;
      const py = ((seed * 131 + Math.sin(t * 0.8 + i) * 24 + t * 8) % (height + 24)) - 12;
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(t * 0.9 + i);
      if (world === 1 || world === 3) {
        // Drifting Sakura / Crimson Petals
        ctx.beginPath();
        ctx.ellipse(0, 0, 4.2, 2.2, 0, 0, Math.PI * 2);
        ctx.fillStyle = world === 1 ? 'rgba(249, 168, 212, 0.58)' : 'rgba(253, 164, 175, 0.55)';
        ctx.fill();
      } else if (world === 4) {
        // Aqua Lagoon Fireflies
        ctx.beginPath();
        ctx.arc(0, 0, 2.4 + Math.sin(t * 4 + i) * 0.8, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(125, 211, 252, 0.65)';
        ctx.fill();
      } else if (world === 5) {
        // Prismatic Skylight Sparkles
        ctx.beginPath();
        ctx.arc(0, 0, 2.3 + Math.sin(t * 4.5 + i) * 0.9, 0, Math.PI * 2);
        ctx.fillStyle = i % 2 === 0 ? 'rgba(196, 181, 253, 0.7)' : 'rgba(254, 240, 138, 0.7)';
        ctx.fill();
      } else {
        // Golden Terraces Pollen Sunbeams
        ctx.beginPath();
        ctx.arc(0, 0, 2.2, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(253, 224, 71, 0.55)';
        ctx.fill();
      }
      ctx.restore();
    }
    ctx.restore();
  };

  const drawCurlingTendril = (
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    angle: number
  ) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.bezierCurveTo(6, -4, 11, 2, 8, 6);
    ctx.bezierCurveTo(5, 8, 4, 4, 6.5, 3);
    ctx.strokeStyle = '#65A30D';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.restore();
  };

  const drawTinyVineBlossom = (ctx: CanvasRenderingContext2D, x: number, y: number, phase: number) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(phase * 0.3);
    for (let p = 0; p < 5; p++) {
      const pa = (p * Math.PI * 2) / 5;
      ctx.beginPath();
      ctx.ellipse(Math.cos(pa) * 3.5, Math.sin(pa) * 3.5, 2.5, 1.5, pa, 0, Math.PI * 2);
      ctx.fillStyle = '#FFFDF5';
      ctx.fill();
    }
    ctx.beginPath();
    ctx.arc(0, 0, 2, 0, Math.PI * 2);
    ctx.fillStyle = '#F59E0B';
    ctx.fill();
    ctx.restore();
  };

  const drawBotanicalLeaflet = (
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    angle: number,
    length: number
  ) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);

    // Shadow on soil
    ctx.beginPath();
    ctx.ellipse(length * 0.55 + 1.5, 2, length * 0.42, length * 0.22, 0, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(10, 14, 7, 0.3)';
    ctx.fill();

    // Petiole
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(length * 0.15, -1, length * 0.28, 0);
    ctx.strokeStyle = '#1E4620';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    const bladeStart = length * 0.22;
    const bladeLen = length * 0.78;

    ctx.beginPath();
    ctx.moveTo(bladeStart, 0);
    ctx.bezierCurveTo(
      bladeStart + bladeLen * 0.35,
      -bladeLen * 0.52,
      bladeStart + bladeLen * 0.75,
      -bladeLen * 0.36,
      bladeStart + bladeLen,
      0
    );
    ctx.bezierCurveTo(
      bladeStart + bladeLen * 0.75,
      bladeLen * 0.36,
      bladeStart + bladeLen * 0.35,
      bladeLen * 0.52,
      bladeStart,
      0
    );
    ctx.closePath();

    const leafGrad = ctx.createLinearGradient(
      bladeStart,
      -bladeLen * 0.45,
      bladeStart + bladeLen,
      bladeLen * 0.45
    );
    leafGrad.addColorStop(0, '#86EFAC');
    leafGrad.addColorStop(0.45, '#22C55E');
    leafGrad.addColorStop(1, '#14532D');
    ctx.fillStyle = leafGrad;
    ctx.fill();

    ctx.strokeStyle = '#0D3318';
    ctx.lineWidth = 0.8;
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(bladeStart, 0);
    ctx.lineTo(bladeStart + bladeLen * 0.92, 0);
    ctx.strokeStyle = '#BBF7D0';
    ctx.lineWidth = 0.9;
    ctx.stroke();

    ctx.restore();
  };

  const drawApicalGrowthTip = (
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    isLoop: boolean,
    t: number
  ) => {
    ctx.save();
    ctx.translate(x, y);

    const glowRad = 10 + Math.sin(t * 5.5) * 2.2;
    const aura = ctx.createRadialGradient(0, 0, 1, 0, 0, glowRad);
    aura.addColorStop(0, isLoop ? 'rgba(254, 240, 138, 0.95)' : 'rgba(134, 239, 172, 0.9)');
    aura.addColorStop(1, 'rgba(34, 197, 94, 0)');
    ctx.beginPath();
    ctx.arc(0, 0, glowRad, 0, Math.PI * 2);
    ctx.fillStyle = aura;
    ctx.fill();

    ctx.save();
    ctx.rotate(-0.42);
    ctx.beginPath();
    ctx.ellipse(-2.5, -5.5, 2.5, 5, -0.2, 0, Math.PI * 2);
    ctx.fillStyle = isLoop ? '#FDE047' : '#84CC16';
    ctx.fill();
    ctx.restore();

    ctx.save();
    ctx.rotate(0.42);
    ctx.beginPath();
    ctx.ellipse(2.5, -5.5, 2.5, 5, 0.2, 0, Math.PI * 2);
    ctx.fillStyle = isLoop ? '#FDE047' : '#84CC16';
    ctx.fill();
    ctx.restore();

    ctx.beginPath();
    ctx.arc(0, -1, 3.6, 0, Math.PI * 2);
    ctx.fillStyle = isLoop ? '#FEF08A' : '#ECFCCB';
    ctx.fill();
    ctx.strokeStyle = isLoop ? '#B45309' : '#15803D';
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.restore();
  };

  // =========================================================================
  // 5. VOLUMETRIC FLOWERS WITH BASAL LEAVES & UNFURLING BLOOM ANIMATION
  // =========================================================================
  const drawBasalLeafRosette = (ctx: CanvasRenderingContext2D, radius: number) => {
    const angles = [0.55, 2.15, 3.7, 5.25];
    for (let i = 0; i < angles.length; i++) {
      ctx.save();
      ctx.rotate(angles[i]);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.bezierCurveTo(
        -radius * 0.24,
        -radius * 0.45,
        -radius * 0.2,
        -radius * 0.88,
        0,
        -radius * 0.96
      );
      ctx.bezierCurveTo(
        radius * 0.2,
        -radius * 0.88,
        radius * 0.24,
        -radius * 0.45,
        0,
        0
      );
      const lg = ctx.createLinearGradient(0, 0, 0, -radius * 0.96);
      lg.addColorStop(0, '#143D1D');
      lg.addColorStop(0.65, '#2E7D3E');
      lg.addColorStop(1, '#65A34E');
      ctx.fillStyle = lg;
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(0, -radius * 0.12);
      ctx.lineTo(0, -radius * 0.82);
      ctx.strokeStyle = 'rgba(187, 247, 208, 0.45)';
      ctx.lineWidth = 0.9;
      ctx.stroke();
      ctx.restore();
    }
  };

  const drawVolumetricFlower = (
    ctx: CanvasRenderingContext2D,
    species: FlowerSpecies,
    radius: number,
    bloomProgress: number,
    pulse: number,
    t: number,
    armor: number = 0
  ) => {
    // Grounding soil shadow + 4-leaf basal rosette
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(2, 4, radius * 0.82, radius * 0.72, 0, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(14, 7, 3, 0.48)';
    ctx.fill();
    drawBasalLeafRosette(ctx, radius * 0.94);
    ctx.restore();

    if (bloomProgress <= 0.02) {
      drawPlumpSleepingBud(ctx, species, radius * 0.82, 0);
      if (armor > 0) {
        ctx.save();
        ctx.beginPath();
        ctx.arc(0, -radius * 0.05, radius * 0.72, 0, Math.PI * 2);
        ctx.strokeStyle = '#D9941E';
        ctx.lineWidth = 3.2;
        ctx.setLineDash([5, 3]);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.beginPath();
        ctx.arc(radius * 0.52, -radius * 0.52, radius * 0.21, 0, Math.PI * 2);
        ctx.fillStyle = '#B45309';
        ctx.fill();
        ctx.strokeStyle = '#FEF3C7';
        ctx.lineWidth = 1.2;
        ctx.stroke();
        ctx.restore();
      }
      return;
    }

    if (bloomProgress >= 0.98) {
      drawLayeredRadiantBlossom(ctx, species, radius, pulse, t, 1.0);
      return;
    }

    // Organic unfurling: calyx peels back as multi-tier petals open smoothly outward
    const peel = Math.min(1, bloomProgress * 1.4);
    if (peel < 0.95) {
      ctx.save();
      ctx.globalAlpha = 1 - peel * 0.85;
      drawPlumpSleepingBud(ctx, species, radius * 0.82, peel);
      ctx.restore();
    }

    const unfurl = 0.28 + 0.72 * Math.sin((bloomProgress * Math.PI) / 2);
    drawLayeredRadiantBlossom(ctx, species, radius * unfurl, pulse, t, bloomProgress);
  };

  const drawPlumpSleepingBud = (
    ctx: CanvasRenderingContext2D,
    species: FlowerSpecies,
    radius: number,
    peelProgress: number
  ) => {
    ctx.save();

    // Gentle green sepal collar cradling the base of closed buds
    const drawGreenCalyxBase = (
      yOffset: number,
      widthScale: number,
      darkGreen: string,
      midGreen: string
    ) => {
      ctx.save();
      ctx.translate(0, yOffset);
      ctx.beginPath();
      ctx.ellipse(0, 0, radius * 0.28 * widthScale, radius * 0.13, 0, 0, Math.PI * 2);
      ctx.fillStyle = darkGreen;
      ctx.fill();

      const spread = peelProgress * 0.55;
      for (const dir of [-1, 1]) {
        ctx.save();
        ctx.rotate(dir * (0.2 + spread));
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.quadraticCurveTo(
          dir * radius * 0.32 * widthScale,
          -radius * 0.08,
          dir * radius * 0.36 * widthScale,
          -radius * 0.28
        );
        ctx.quadraticCurveTo(dir * radius * 0.16 * widthScale, -radius * 0.04, 0, radius * 0.08);
        ctx.closePath();
        ctx.fillStyle = midGreen;
        ctx.fill();
        ctx.restore();
      }
      ctx.restore();
    };

    switch (species) {
      case 'SUNFLOWER': {
        // 1. LARGEST (1.14x): Broad scaly artichoke-dome involucre bud in warm olive-chartreuse green
        const r = radius * 1.14;
        drawGreenCalyxBase(r * 0.34, 1.2, '#2A3F0D', '#4D7C0F');

        // Wide rounded green dome
        ctx.beginPath();
        ctx.ellipse(0, -r * 0.08, r * 0.54, r * 0.44, 0, 0, Math.PI * 2);
        const sunG = ctx.createRadialGradient(-r * 0.16, -r * 0.22, 2, 0, -r * 0.08, r * 0.55);
        sunG.addColorStop(0, '#BEF264');
        sunG.addColorStop(0.48, '#65A30D');
        sunG.addColorStop(1, '#365314');
        ctx.fillStyle = sunG;
        ctx.fill();
        ctx.strokeStyle = '#1A2E05';
        ctx.lineWidth = 1.2;
        ctx.stroke();

        // Overlapping pointed artichoke bract scales tightly clasped shut
        for (let i = -2; i <= 2; i++) {
          ctx.save();
          ctx.translate(i * r * 0.15, r * 0.06);
          ctx.rotate(i * 0.16);
          ctx.beginPath();
          ctx.moveTo(-r * 0.15, r * 0.14);
          ctx.quadraticCurveTo(0, -r * 0.44 + Math.abs(i) * r * 0.06, r * 0.15, r * 0.14);
          ctx.closePath();
          ctx.fillStyle = i % 2 === 0 ? '#84CC16' : '#4D7C0F';
          ctx.fill();
          ctx.strokeStyle = '#365314';
          ctx.lineWidth = 0.9;
          ctx.stroke();
          ctx.restore();
        }
        break;
      }

      case 'POPPY': {
        // 2. MEDIUM-TALL (0.92x): Nodding ribbed ovoid calyx pod on curved stem in deep viridian-emerald green
        const r = radius * 0.92;
        ctx.beginPath();
        ctx.moveTo(0, r * 0.58);
        ctx.quadraticCurveTo(r * 0.18, r * 0.34, 0, r * 0.22);
        ctx.strokeStyle = '#14532D';
        ctx.lineWidth = 3.2;
        ctx.lineCap = 'round';
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(0, -r * 0.78);
        ctx.bezierCurveTo(-r * 0.56, -r * 0.42, -r * 0.5, r * 0.34, 0, r * 0.38);
        ctx.bezierCurveTo(r * 0.5, r * 0.34, r * 0.56, -r * 0.42, 0, -r * 0.78);
        const popG = ctx.createRadialGradient(-r * 0.14, -r * 0.28, 2, 0, -r * 0.12, r * 0.68);
        popG.addColorStop(0, '#6EE7B7');
        popG.addColorStop(0.45, '#15803D');
        popG.addColorStop(1, '#052E16');
        ctx.fillStyle = popG;
        ctx.fill();
        ctx.strokeStyle = '#052E16';
        ctx.lineWidth = 1.1;
        ctx.stroke();

        // Tight vertical twin-sepal suture crease
        ctx.strokeStyle = 'rgba(5, 46, 22, 0.75)';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(0, -r * 0.72);
        ctx.quadraticCurveTo(-r * 0.08, -r * 0.12, 0, r * 0.34);
        ctx.stroke();
        drawGreenCalyxBase(r * 0.38, 0.78, '#052E16', '#166534');
        break;
      }

      case 'ORCHID': {
        // 3. SLENDER (0.86x): Elongated faceted lance/spindle bud in cool jade-teal green
        const r = radius * 0.86;
        drawGreenCalyxBase(r * 0.42, 0.72, '#0F3E3A', '#0F766E');

        ctx.beginPath();
        ctx.moveTo(0, -r * 1.0);
        ctx.bezierCurveTo(-r * 0.34, -r * 0.46, -r * 0.32, r * 0.2, 0, r * 0.44);
        ctx.bezierCurveTo(r * 0.32, r * 0.2, r * 0.34, -r * 0.46, 0, -r * 1.0);
        const orcG = ctx.createLinearGradient(-r * 0.28, -r * 0.8, r * 0.28, r * 0.4);
        orcG.addColorStop(0, '#5EEAD4');
        orcG.addColorStop(0.5, '#0F766E');
        orcG.addColorStop(1, '#134E4A');
        ctx.fillStyle = orcG;
        ctx.fill();
        ctx.strokeStyle = '#042F2E';
        ctx.lineWidth = 1.1;
        ctx.stroke();

        // Crisp central longitudinal keel rib
        ctx.beginPath();
        ctx.moveTo(0, -r * 0.94);
        ctx.lineTo(0, r * 0.38);
        ctx.strokeStyle = 'rgba(153, 246, 228, 0.58)';
        ctx.lineWidth = 1.2;
        ctx.stroke();
        break;
      }

      case 'BLUEBELL': {
        // 4. PETITE CLUSTER (0.72x): Graceful arched stalk with 3 tiny tightly pinched spring-lime tear budlets
        const r = radius * 0.78;
        ctx.beginPath();
        ctx.moveTo(-r * 0.24, r * 0.58);
        ctx.bezierCurveTo(-r * 0.52, -r * 0.42, r * 0.08, -r * 0.88, r * 0.48, -r * 0.42);
        ctx.strokeStyle = '#3F6212';
        ctx.lineWidth = 2.6;
        ctx.lineCap = 'round';
        ctx.stroke();

        const budlets = [
          { x: -r * 0.26, y: -r * 0.14, rot: 0.26, scale: 0.84 },
          { x: r * 0.08, y: -r * 0.32, rot: 0.05, scale: 0.94 },
          { x: r * 0.38, y: -r * 0.08, rot: -0.24, scale: 0.86 },
        ];
        for (const b of budlets) {
          ctx.save();
          ctx.translate(b.x, b.y);
          ctx.rotate(b.rot);
          ctx.scale(b.scale, b.scale);
          ctx.beginPath();
          ctx.moveTo(0, -r * 0.3);
          ctx.bezierCurveTo(-r * 0.22, -r * 0.12, -r * 0.22, r * 0.22, 0, r * 0.4);
          ctx.bezierCurveTo(r * 0.22, r * 0.22, r * 0.22, -r * 0.12, 0, -r * 0.3);
          const bbG = ctx.createLinearGradient(0, -r * 0.3, 0, r * 0.4);
          bbG.addColorStop(0, '#4D7C0F');
          bbG.addColorStop(0.55, '#84CC16');
          bbG.addColorStop(1, '#ECFCCB');
          ctx.fillStyle = bbG;
          ctx.fill();
          ctx.strokeStyle = '#365314';
          ctx.lineWidth = 0.95;
          ctx.stroke();
          ctx.restore();
        }
        break;
      }

      case 'CLOVER': {
        // 5. COMPACT SMALL (0.78x): Trefoil leaf cup cradling tightly packed shamrock-kelly green bud beads
        const r = radius * 0.8;
        for (let i = 0; i < 3; i++) {
          ctx.save();
          ctx.rotate((i * Math.PI * 2) / 3 + Math.PI);
          ctx.beginPath();
          ctx.ellipse(0, -r * 0.34, r * 0.24, r * 0.3, 0, 0, Math.PI * 2);
          const leafG = ctx.createLinearGradient(0, 0, 0, -r * 0.64);
          leafG.addColorStop(0, '#064E3B');
          leafG.addColorStop(1, '#10B981');
          ctx.fillStyle = leafG;
          ctx.fill();
          ctx.restore();
        }
        for (let f = 0; f < 6; f++) {
          const fa = (f * Math.PI * 2) / 6;
          ctx.beginPath();
          ctx.arc(Math.cos(fa) * r * 0.17, Math.sin(fa) * r * 0.17, r * 0.17, 0, Math.PI * 2);
          ctx.fillStyle = f % 2 === 0 ? '#059669' : '#34D399';
          ctx.fill();
        }
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.2, 0, Math.PI * 2);
        ctx.fillStyle = '#A7F3D0';
        ctx.fill();
        ctx.strokeStyle = '#064E3B';
        ctx.lineWidth = 0.9;
        ctx.stroke();
        break;
      }

      case 'PRISMATIC_LOTUS': {
        // 6. TALL CONICAL (1.02x): Upright fluted lotus cone wrapped in silvery celadon-mint bracts
        const r = radius * 1.02;
        drawGreenCalyxBase(r * 0.38, 0.96, '#0F766E', '#10B981');

        for (const dir of [-1, 1]) {
          ctx.beginPath();
          ctx.moveTo(0, r * 0.3);
          ctx.bezierCurveTo(
            dir * r * 0.48,
            r * 0.04,
            dir * r * 0.4,
            -r * 0.54,
            dir * r * 0.1,
            -r * 0.78
          );
          ctx.closePath();
          ctx.fillStyle = dir === -1 ? '#34D399' : '#6EE7B7';
          ctx.fill();
        }

        ctx.beginPath();
        ctx.moveTo(0, -r * 0.94);
        ctx.bezierCurveTo(-r * 0.34, -r * 0.42, -r * 0.3, r * 0.2, 0, r * 0.32);
        ctx.bezierCurveTo(r * 0.3, r * 0.2, r * 0.34, -r * 0.42, 0, -r * 0.94);
        const lotG = ctx.createLinearGradient(0, -r * 0.94, 0, r * 0.32);
        lotG.addColorStop(0, '#D1FAE5');
        lotG.addColorStop(0.5, '#34D399');
        lotG.addColorStop(1, '#0F766E');
        ctx.fillStyle = lotG;
        ctx.fill();
        ctx.strokeStyle = '#064E3B';
        ctx.lineWidth = 1.05;
        ctx.stroke();
        break;
      }

      case 'PEONY':
      default: {
        // 7. PLUMP GLOBE (0.98x): Tightly swirled spherical cabbage-bud in deep forest-moss green
        const r = radius * 0.98;
        drawGreenCalyxBase(r * 0.38, 0.95, '#0F3D1F', '#15803D');

        ctx.beginPath();
        ctx.arc(0, -r * 0.1, r * 0.46, 0, Math.PI * 2);
        const peoG = ctx.createRadialGradient(-r * 0.14, -r * 0.28, 2, 0, -r * 0.1, r * 0.48);
        peoG.addColorStop(0, '#86EFAC');
        peoG.addColorStop(0.45, '#16A34A');
        peoG.addColorStop(1, '#14532D');
        ctx.fillStyle = peoG;
        ctx.fill();
        ctx.strokeStyle = '#052E16';
        ctx.lineWidth = 1.2;
        ctx.stroke();

        // Tightly clasped overlapping sepal wrap arcs
        ctx.strokeStyle = '#052E16';
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.arc(-r * 0.04, -r * 0.16, r * 0.26, 0.3, Math.PI * 1.25);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(r * 0.08, -r * 0.12, r * 0.22, -Math.PI * 0.85, 0.35);
        ctx.stroke();
        break;
      }
    }

    // Crisp morning dew highlight on closed bud
    ctx.beginPath();
    ctx.arc(-radius * 0.12, -radius * 0.28, 2.2, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.78)';
    ctx.fill();

    ctx.restore();
  };

  const drawSingleSpeciesBlossom = (
    ctx: CanvasRenderingContext2D,
    species: FlowerSpecies,
    radius: number,
    palette: ReturnType<typeof getSpeciesPalette>,
    t: number,
    openFrac: number
  ) => {
    switch (species) {
      case 'SUNFLOWER':
        drawAnatomicalSunflower(ctx, radius);
        break;
      case 'POPPY':
        drawAnatomicalPoppy(ctx, radius);
        break;
      case 'ORCHID':
        drawAnatomicalOrchid(ctx, radius);
        break;
      case 'BLUEBELL':
        drawAnatomicalBluebell(ctx, radius);
        break;
      case 'CLOVER':
        drawAnatomicalClover(ctx, radius);
        break;
      case 'PRISMATIC_LOTUS':
        drawAnatomicalLotus(ctx, radius, t);
        break;
      case 'PEONY':
      default:
        drawAnatomicalPeony(ctx, radius, palette, openFrac);
        break;
    }
  };

  const drawLayeredRadiantBlossom = (
    ctx: CanvasRenderingContext2D,
    species: FlowerSpecies,
    radius: number,
    pulse: number,
    t: number,
    openFrac: number
  ) => {
    const palette = getSpeciesPalette(species);
    ctx.save();

    const glowRad = radius * (1.22 + pulse * 0.05);
    const aura = ctx.createRadialGradient(0, 0, radius * 0.28, 0, 0, glowRad);
    aura.addColorStop(0, 'rgba(254, 240, 138, 0.38)');
    aura.addColorStop(0.7, 'rgba(245, 158, 11, 0.15)');
    aura.addColorStop(1, 'rgba(253, 224, 71, 0)');
    ctx.beginPath();
    ctx.arc(0, 0, glowRad, 0, Math.PI * 2);
    ctx.fillStyle = aura;
    ctx.fill();

    // Multi-flower bouquet cluster: 3 companion blossoms nestled around a larger hero blossom
    const companions = [
      { dx: -radius * 0.44, dy: radius * 0.34, scale: 0.46, rot: -0.35 },
      { dx: radius * 0.46, dy: radius * 0.28, scale: 0.43, rot: 0.42 },
      { dx: radius * 0.36, dy: -radius * 0.42, scale: 0.39, rot: 0.18 },
    ];
    for (const comp of companions) {
      ctx.save();
      ctx.translate(comp.dx, comp.dy);
      ctx.rotate(comp.rot);
      drawSingleSpeciesBlossom(ctx, species, radius * comp.scale, palette, t, openFrac);
      ctx.restore();
    }

    // Primary hero blossom slightly lifted above the cluster
    ctx.save();
    ctx.translate(-radius * 0.07, -radius * 0.06);
    drawSingleSpeciesBlossom(ctx, species, radius * 0.84, palette, t, openFrac);
    ctx.restore();

    ctx.restore();
  };

  const drawAnatomicalPeony = (
    ctx: CanvasRenderingContext2D,
    radius: number,
    palette: ReturnType<typeof getSpeciesPalette>,
    openFrac: number
  ) => {
    // Tier 1: Outer Guard Petals
    for (let i = 0; i < 6; i++) {
      const angle = (i * Math.PI * 2) / 6 + (1 - openFrac) * 0.25;
      ctx.save();
      ctx.rotate(angle);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.bezierCurveTo(-radius * 0.52, -radius * 0.45, -radius * 0.38, -radius * 0.96, 0, -radius * 0.94);
      ctx.bezierCurveTo(radius * 0.38, -radius * 0.96, radius * 0.52, -radius * 0.45, 0, 0);

      const pGrad = ctx.createLinearGradient(0, 0, 0, -radius * 0.94);
      pGrad.addColorStop(0, palette.petalDark);
      pGrad.addColorStop(0.6, palette.petal);
      pGrad.addColorStop(1, palette.petalLight);
      ctx.fillStyle = pGrad;
      ctx.fill();

      ctx.strokeStyle = 'rgba(255, 240, 245, 0.35)';
      ctx.lineWidth = 0.9;
      ctx.stroke();
      ctx.restore();
    }

    // Tier 2: Ruffled Mid Petals
    for (let i = 0; i < 8; i++) {
      const angle = (i * Math.PI * 2) / 8 + 0.35;
      ctx.save();
      ctx.rotate(angle);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.bezierCurveTo(-radius * 0.4, -radius * 0.35, -radius * 0.28, -radius * 0.76, 0, -radius * 0.74);
      ctx.bezierCurveTo(radius * 0.28, -radius * 0.76, radius * 0.4, -radius * 0.35, 0, 0);

      const pGrad2 = ctx.createLinearGradient(0, 0, 0, -radius * 0.74);
      pGrad2.addColorStop(0, palette.petalDark);
      pGrad2.addColorStop(0.55, palette.petal);
      pGrad2.addColorStop(1, '#FFE4E6');
      ctx.fillStyle = pGrad2;
      ctx.fill();
      ctx.restore();
    }

    // Tier 3: Velvet Inner Rosette
    for (let i = 0; i < 6; i++) {
      const angle = (i * Math.PI * 2) / 6 + 0.6;
      ctx.save();
      ctx.rotate(angle);
      ctx.beginPath();
      ctx.ellipse(0, -radius * 0.36, radius * 0.19, radius * 0.3, 0, 0, Math.PI * 2);
      ctx.fillStyle = palette.petalLight;
      ctx.fill();
      ctx.restore();
    }

    // Filigree Stamens & Golden Anthers
    ctx.beginPath();
    ctx.arc(0, 0, radius * 0.25, 0, Math.PI * 2);
    ctx.fillStyle = '#B45309';
    ctx.fill();

    ctx.strokeStyle = '#FEF08A';
    ctx.lineWidth = 1.2;
    for (let s = 0; s < 12; s++) {
      const sa = (s * Math.PI * 2) / 12;
      const sr = radius * 0.22;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(sa) * sr, Math.sin(sa) * sr);
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(Math.cos(sa) * sr, Math.sin(sa) * sr, 1.7, 0, Math.PI * 2);
      ctx.fillStyle = '#FEF08A';
      ctx.fill();
    }
  };

  const drawAnatomicalSunflower = (ctx: CanvasRenderingContext2D, radius: number) => {
    // Back Ray Layer (18 warm golden rays)
    for (let i = 0; i < 18; i++) {
      const angle = (i * Math.PI * 2) / 18;
      ctx.save();
      ctx.rotate(angle);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.bezierCurveTo(-radius * 0.17, -radius * 0.46, -radius * 0.14, -radius * 0.88, 0, -radius * 0.98);
      ctx.bezierCurveTo(radius * 0.14, -radius * 0.88, radius * 0.17, -radius * 0.46, 0, 0);

      const rayGrad = ctx.createLinearGradient(0, 0, 0, -radius * 0.98);
      rayGrad.addColorStop(0, '#B45309');
      rayGrad.addColorStop(0.5, '#F59E0B');
      rayGrad.addColorStop(1, '#FEF08A');
      ctx.fillStyle = rayGrad;
      ctx.fill();

      ctx.strokeStyle = 'rgba(180, 83, 9, 0.5)';
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.moveTo(0, -radius * 0.25);
      ctx.lineTo(0, -radius * 0.88);
      ctx.stroke();
      ctx.restore();
    }

    // Chocolate Disc with Fibonacci Spirals
    const discRadius = radius * 0.42;
    const discGrad = ctx.createRadialGradient(-discRadius * 0.2, -discRadius * 0.2, 1, 0, 0, discRadius);
    discGrad.addColorStop(0, '#291104');
    discGrad.addColorStop(0.7, '#451A03');
    discGrad.addColorStop(1, '#78350F');
    ctx.beginPath();
    ctx.arc(0, 0, discRadius, 0, Math.PI * 2);
    ctx.fillStyle = discGrad;
    ctx.fill();

    for (let r = 1; r <= 4; r++) {
      const dotsInRing = r * 6;
      const ringRad = (r / 4) * (discRadius * 0.85);
      for (let d = 0; d < dotsInRing; d++) {
        const da = (d * Math.PI * 2) / dotsInRing + r * 0.4;
        ctx.beginPath();
        ctx.arc(Math.cos(da) * ringRad, Math.sin(da) * ringRad, 1.25, 0, Math.PI * 2);
        ctx.fillStyle = r === 4 ? '#FBBF24' : '#92400E';
        ctx.fill();
      }
    }
  };

  const drawAnatomicalPoppy = (ctx: CanvasRenderingContext2D, radius: number) => {
    for (let i = 0; i < 4; i++) {
      const angle = (i * Math.PI * 2) / 4;
      ctx.save();
      ctx.rotate(angle);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.bezierCurveTo(-radius * 0.72, -radius * 0.5, -radius * 0.65, -radius * 0.96, 0, -radius * 0.92);
      ctx.bezierCurveTo(radius * 0.65, -radius * 0.96, radius * 0.72, -radius * 0.5, 0, 0);

      const poppyGrad = ctx.createRadialGradient(0, 0, radius * 0.14, 0, -radius * 0.5, radius * 0.88);
      poppyGrad.addColorStop(0, '#7F1D1D');
      poppyGrad.addColorStop(0.55, '#DC2626');
      poppyGrad.addColorStop(1, '#F87171');
      ctx.fillStyle = poppyGrad;
      ctx.fill();

      ctx.beginPath();
      ctx.ellipse(0, -radius * 0.22, radius * 0.2, radius * 0.16, 0, 0, Math.PI * 2);
      ctx.fillStyle = '#0F172A';
      ctx.fill();
      ctx.restore();
    }

    ctx.beginPath();
    ctx.arc(0, 0, radius * 0.24, 0, Math.PI * 2);
    ctx.fillStyle = '#047857';
    ctx.fill();

    ctx.strokeStyle = '#A7F3D0';
    ctx.lineWidth = 1.3;
    for (let r = 0; r < 8; r++) {
      const ra = (r * Math.PI * 2) / 8;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(ra) * radius * 0.22, Math.sin(ra) * radius * 0.22);
      ctx.stroke();
    }
  };

  const drawAnatomicalOrchid = (ctx: CanvasRenderingContext2D, radius: number) => {
    const sepalAngles = [-Math.PI / 2, Math.PI * 0.25, Math.PI * 0.75];
    for (const sa of sepalAngles) {
      ctx.save();
      ctx.rotate(sa);
      ctx.beginPath();
      ctx.ellipse(0, -radius * 0.58, radius * 0.26, radius * 0.45, 0, 0, Math.PI * 2);
      const og = ctx.createLinearGradient(0, -radius * 0.1, 0, -radius * 1.0);
      og.addColorStop(0, '#D8B4FE');
      og.addColorStop(1, '#FAF5FF');
      ctx.fillStyle = og;
      ctx.fill();
      ctx.strokeStyle = '#C084FC';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.restore();
    }

    ctx.save();
    ctx.beginPath();
    ctx.ellipse(-radius * 0.48, -radius * 0.08, radius * 0.42, radius * 0.3, -0.3, 0, Math.PI * 2);
    ctx.ellipse(radius * 0.48, -radius * 0.08, radius * 0.42, radius * 0.3, 0.3, 0, Math.PI * 2);
    ctx.fillStyle = '#A855F7';
    ctx.fill();
    ctx.restore();

    ctx.save();
    ctx.beginPath();
    ctx.moveTo(0, -radius * 0.1);
    ctx.bezierCurveTo(-radius * 0.3, radius * 0.2, -radius * 0.2, radius * 0.62, 0, radius * 0.68);
    ctx.bezierCurveTo(radius * 0.2, radius * 0.62, radius * 0.3, radius * 0.2, 0, -radius * 0.1);
    ctx.fillStyle = '#7E22CE';
    ctx.fill();

    ctx.beginPath();
    ctx.ellipse(0, radius * 0.15, radius * 0.14, radius * 0.18, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#FBBF24';
    ctx.fill();
    ctx.restore();
  };

  const drawAnatomicalBluebell = (ctx: CanvasRenderingContext2D, radius: number) => {
    for (let i = 0; i < 6; i++) {
      const angle = (i * Math.PI * 2) / 6;
      ctx.save();
      ctx.rotate(angle);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.bezierCurveTo(-radius * 0.22, -radius * 0.4, -radius * 0.25, -radius * 0.84, 0, -radius * 0.94);
      ctx.bezierCurveTo(radius * 0.25, -radius * 0.84, radius * 0.22, -radius * 0.4, 0, 0);

      const bbGrad = ctx.createLinearGradient(0, 0, 0, -radius * 0.94);
      bbGrad.addColorStop(0, '#1E3A8A');
      bbGrad.addColorStop(0.6, '#38BDF8');
      bbGrad.addColorStop(1, '#E0F2FE');
      ctx.fillStyle = bbGrad;
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(0, -radius * 0.15);
      ctx.lineTo(0, -radius * 0.8);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.5)';
      ctx.lineWidth = 0.8;
      ctx.stroke();
      ctx.restore();
    }

    ctx.beginPath();
    ctx.arc(0, 0, radius * 0.22, 0, Math.PI * 2);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
  };

  const drawAnatomicalClover = (ctx: CanvasRenderingContext2D, radius: number) => {
    for (let i = 0; i < 3; i++) {
      const angle = (i * Math.PI * 2) / 3 - Math.PI / 2;
      ctx.save();
      ctx.rotate(angle);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.bezierCurveTo(-radius * 0.42, -radius * 0.35, -radius * 0.36, -radius * 0.86, 0, -radius * 0.72);
      ctx.bezierCurveTo(radius * 0.36, -radius * 0.86, radius * 0.42, -radius * 0.35, 0, 0);
      const cg = ctx.createLinearGradient(0, 0, 0, -radius * 0.85);
      cg.addColorStop(0, '#047857');
      cg.addColorStop(1, '#34D399');
      ctx.fillStyle = cg;
      ctx.fill();

      ctx.strokeStyle = 'rgba(236, 253, 245, 0.78)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-radius * 0.18, -radius * 0.45);
      ctx.lineTo(0, -radius * 0.52);
      ctx.lineTo(radius * 0.18, -radius * 0.45);
      ctx.stroke();
      ctx.restore();
    }

    ctx.beginPath();
    ctx.arc(0, 0, radius * 0.32, 0, Math.PI * 2);
    ctx.fillStyle = '#F472B6';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(-radius * 0.06, -radius * 0.06, radius * 0.12, 0, Math.PI * 2);
    ctx.fillStyle = '#FCE7F3';
    ctx.fill();
  };

  const drawAnatomicalLotus = (ctx: CanvasRenderingContext2D, radius: number, t: number) => {
    for (let i = 0; i < 10; i++) {
      const angle = (i * Math.PI * 2) / 10 + Math.sin(t) * 0.05;
      ctx.save();
      ctx.rotate(angle);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.bezierCurveTo(-radius * 0.28, -radius * 0.45, -radius * 0.22, -radius * 0.92, 0, -radius * 0.96);
      ctx.bezierCurveTo(radius * 0.22, -radius * 0.92, radius * 0.28, -radius * 0.45, 0, 0);

      const lotusGrad = ctx.createLinearGradient(0, 0, 0, -radius * 0.96);
      lotusGrad.addColorStop(0, '#FDF2F8');
      lotusGrad.addColorStop(0.55, '#F472B6');
      lotusGrad.addColorStop(1, '#93C5FD');
      ctx.fillStyle = lotusGrad;
      ctx.fill();
      ctx.restore();
    }

    ctx.beginPath();
    ctx.arc(0, 0, radius * 0.32, 0, Math.PI * 2);
    ctx.fillStyle = '#10B981';
    ctx.fill();

    for (let p = 0; p < 7; p++) {
      const pa = (p * Math.PI * 2) / 7;
      const pr = radius * 0.18;
      ctx.beginPath();
      ctx.arc(Math.cos(pa) * pr, Math.sin(pa) * pr, 2.2, 0, Math.PI * 2);
      ctx.fillStyle = '#FEF08A';
      ctx.fill();
    }
  };

  // =========================================================================
  // AUTHENTIC 3D CRAGGY GARDEN BOULDER WITH MOSS & COMPANION COBBLE
  // =========================================================================
  const drawCraggyGardenBoulder = (ctx: CanvasRenderingContext2D, radius: number, seed: number) => {
    ctx.save();

    // 1. Recessed earth shadow beneath stone
    ctx.beginPath();
    ctx.ellipse(2.5, radius * 0.32, radius * 0.96, radius * 0.56, -0.08, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(14, 7, 3, 0.65)';
    ctx.fill();

    // 2. Irregular Multi-Faceted Granite Boulder Silhouette
    const pts: [number, number][] = [
      [-radius * 0.88, radius * 0.14],
      [-radius * 0.82, -radius * 0.38],
      [-radius * 0.34, -radius * 0.78],
      [radius * 0.26, -radius * 0.82],
      [radius * 0.78, -radius * 0.44],
      [radius * 0.92, radius * 0.12],
      [radius * 0.62, radius * 0.58],
      [-radius * 0.18, radius * 0.68],
      [-radius * 0.72, radius * 0.48],
    ];

    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) {
      ctx.lineTo(pts[i][0], pts[i][1]);
    }
    ctx.closePath();

    const baseGrad = ctx.createLinearGradient(-radius * 0.6, -radius * 0.8, radius * 0.7, radius * 0.7);
    baseGrad.addColorStop(0, '#C7BFB0');   // Sunlit upper limestone/granite
    baseGrad.addColorStop(0.45, '#8F877A'); // Warm weathered stone midtone
    baseGrad.addColorStop(1, '#4A443B');    // Deep underside shadow
    ctx.fillStyle = baseGrad;
    ctx.fill();

    ctx.strokeStyle = '#363029';
    ctx.lineWidth = 1.6;
    ctx.stroke();

    // 3. Chiseled Top-Left Highlight Facet Plane
    ctx.beginPath();
    ctx.moveTo(-radius * 0.78, -radius * 0.32);
    ctx.lineTo(-radius * 0.34, -radius * 0.76);
    ctx.lineTo(radius * 0.22, -radius * 0.78);
    ctx.lineTo(radius * 0.08, -radius * 0.22);
    ctx.lineTo(-radius * 0.48, -radius * 0.05);
    ctx.closePath();
    ctx.fillStyle = 'rgba(236, 229, 214, 0.42)';
    ctx.fill();

    // 4. Shaded Right/Lower Steep Rock Face
    ctx.beginPath();
    ctx.moveTo(radius * 0.08, -radius * 0.22);
    ctx.lineTo(radius * 0.74, -radius * 0.4);
    ctx.lineTo(radius * 0.88, radius * 0.12);
    ctx.lineTo(radius * 0.58, radius * 0.54);
    ctx.lineTo(-radius * 0.16, radius * 0.64);
    ctx.lineTo(-radius * 0.18, radius * 0.12);
    ctx.closePath();
    ctx.fillStyle = 'rgba(44, 39, 34, 0.42)';
    ctx.fill();

    // 5. Natural Hairline Rock Fissure & Mineral Quartz Flecks
    ctx.strokeStyle = 'rgba(40, 34, 28, 0.72)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(-radius * 0.35, -radius * 0.2);
    ctx.lineTo(-radius * 0.02, -radius * 0.04);
    ctx.lineTo(radius * 0.36, -radius * 0.28);
    ctx.moveTo(-radius * 0.02, -radius * 0.04);
    ctx.lineTo(radius * 0.14, radius * 0.38);
    ctx.stroke();

    for (let s = 0; s < 5; s++) {
      const fx = (((seed + s * 17) % 11) - 5) * radius * 0.11;
      const fy = (((seed + s * 23) % 9) - 4) * radius * 0.11;
      ctx.beginPath();
      ctx.arc(fx, fy, 1.3, 0, Math.PI * 2);
      ctx.fillStyle = s % 2 === 0 ? 'rgba(255, 250, 240, 0.5)' : 'rgba(35, 30, 26, 0.45)';
      ctx.fill();
    }

    // 6. Velvety Cushion Moss clinging to upper-left shoulder
    ctx.save();
    ctx.beginPath();
    ctx.arc(-radius * 0.44, -radius * 0.36, radius * 0.24, 0, Math.PI * 2);
    ctx.arc(-radius * 0.22, -radius * 0.48, radius * 0.18, 0, Math.PI * 2);
    ctx.arc(-radius * 0.58, -radius * 0.18, radius * 0.15, 0, Math.PI * 2);
    const mossGrad = ctx.createRadialGradient(-radius * 0.38, -radius * 0.4, 1, -radius * 0.38, -radius * 0.36, radius * 0.35);
    mossGrad.addColorStop(0, '#84CC5C');
    mossGrad.addColorStop(1, '#3D6E2E');
    ctx.fillStyle = mossGrad;
    ctx.fill();
    ctx.restore();

    // 7. Smaller Companion River Cobble at lower-right base
    ctx.save();
    ctx.translate(radius * 0.64, radius * 0.44);
    ctx.beginPath();
    ctx.ellipse(0, 0, radius * 0.28, radius * 0.2, -0.35, 0, Math.PI * 2);
    const cobbleGrad = ctx.createLinearGradient(-radius * 0.2, -radius * 0.2, radius * 0.2, radius * 0.2);
    cobbleGrad.addColorStop(0, '#B8B0A0');
    cobbleGrad.addColorStop(1, '#585147');
    ctx.fillStyle = cobbleGrad;
    ctx.fill();
    ctx.strokeStyle = '#363029';
    ctx.lineWidth = 1.1;
    ctx.stroke();
    ctx.restore();

    ctx.restore();
  };

  const drawThornyBramble = (
    ctx: CanvasRenderingContext2D,
    radius: number,
    hp: number,
    _t: number
  ) => {
    ctx.save();
    ctx.strokeStyle = '#3F2E18';
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.arc(0, 0, radius * 0.72, 0, Math.PI * 1.85);
    ctx.stroke();

    ctx.fillStyle = '#78350F';
    for (const ta of [0.4, 1.2, 2.1, 3.4, 4.6]) {
      ctx.save();
      ctx.rotate(ta);
      ctx.beginPath();
      ctx.moveTo(radius * 0.72, 0);
      ctx.lineTo(radius * 0.96, -3.2);
      ctx.lineTo(radius * 0.72, -6.4);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    ctx.beginPath();
    ctx.arc(0, 0, radius * 0.36, 0, Math.PI * 2);
    ctx.fillStyle = '#451A03';
    ctx.fill();
    ctx.strokeStyle = '#D97706';
    ctx.lineWidth = 1.6;
    ctx.stroke();

    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.fillStyle = '#FEF08A';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`${hp}`, 0, 1);
    ctx.restore();
  };

  // =========================================================================
  // REAL LIQUID CRYSTAL WATER DEWDROP ON A CURVED EMERALD LEAF
  // =========================================================================
  const drawLiquidCrystalDewdrop = (
    ctx: CanvasRenderingContext2D,
    radius: number,
    pulse: number,
    t: number
  ) => {
    ctx.save();

    // 1. Fresh Curved Emerald Garden Leaf Cradle
    ctx.save();
    ctx.rotate(-0.35);
    ctx.beginPath();
    ctx.ellipse(2, 4, radius * 0.92, radius * 0.62, 0, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(10, 18, 8, 0.45)';
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(-radius * 0.95, 0);
    ctx.bezierCurveTo(-radius * 0.42, -radius * 0.78, radius * 0.45, -radius * 0.72, radius * 0.96, 0);
    ctx.bezierCurveTo(radius * 0.45, radius * 0.72, -radius * 0.42, radius * 0.78, -radius * 0.95, 0);
    ctx.closePath();

    const leafGrad = ctx.createLinearGradient(-radius, -radius * 0.5, radius, radius * 0.5);
    leafGrad.addColorStop(0, '#14532D');
    leafGrad.addColorStop(0.5, '#22C55E');
    leafGrad.addColorStop(1, '#86EFAC');
    ctx.fillStyle = leafGrad;
    ctx.fill();
    ctx.strokeStyle = '#0F3D1F';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(-radius * 0.85, 0);
    ctx.quadraticCurveTo(0, radius * 0.08, radius * 0.86, 0);
    ctx.strokeStyle = 'rgba(187, 247, 208, 0.55)';
    ctx.lineWidth = 1.1;
    ctx.stroke();
    ctx.restore();

    // 2. Plump Pointed Water Teardrop with Glassy Caustic Refraction
    const wob = 1 + Math.sin(t * 3.4) * 0.03 + pulse * 0.02;
    const dr = radius * 0.66;

    ctx.save();
    ctx.scale(wob, 2 - wob * 0.98);

    // Shadow cast onto leaf beneath droplet
    ctx.beginPath();
    ctx.ellipse(dr * 0.14, dr * 0.45, dr * 0.72, dr * 0.42, 0, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(4, 34, 28, 0.48)';
    ctx.fill();

    // True pointed teardrop contour
    ctx.beginPath();
    ctx.moveTo(0, -dr * 1.12);
    ctx.bezierCurveTo(dr * 0.56, -dr * 0.42, dr * 0.88, dr * 0.16, dr * 0.74, dr * 0.54);
    ctx.bezierCurveTo(dr * 0.56, dr * 0.98, -dr * 0.56, dr * 0.98, -dr * 0.74, dr * 0.54);
    ctx.bezierCurveTo(-dr * 0.88, dr * 0.16, -dr * 0.56, -dr * 0.42, 0, -dr * 1.12);
    ctx.closePath();

    // Translucent water lens fill: deep aqua meniscus -> sky reflection -> bright lower caustic pool
    const dropGrad = ctx.createRadialGradient(
      dr * 0.15,
      dr * 0.48,
      dr * 0.08,
      0,
      dr * 0.06,
      dr * 1.05
    );
    dropGrad.addColorStop(0, 'rgba(224, 248, 255, 0.95)');
    dropGrad.addColorStop(0.45, 'rgba(103, 232, 249, 0.68)');
    dropGrad.addColorStop(0.82, 'rgba(14, 165, 233, 0.78)');
    dropGrad.addColorStop(1, 'rgba(7, 89, 133, 0.92)');
    ctx.fillStyle = dropGrad;
    ctx.fill();

    // Crisp liquid surface rim
    ctx.strokeStyle = 'rgba(224, 242, 254, 0.88)';
    ctx.lineWidth = 1.4;
    ctx.stroke();

    // Bright refracted sunlight caustic crescent at bottom-right inside drop
    ctx.beginPath();
    ctx.arc(dr * 0.14, dr * 0.45, dr * 0.44, 0.15, Math.PI * 0.85);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.88)';
    ctx.lineWidth = 2.6;
    ctx.lineCap = 'round';
    ctx.stroke();

    // Sharp top-left sky window reflection crescent
    ctx.beginPath();
    ctx.ellipse(-dr * 0.25, -dr * 0.24, dr * 0.15, dr * 0.26, -0.45, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.96)';
    ctx.fill();

    // Tiny upper pinpoint highlight
    ctx.beginPath();
    ctx.arc(-dr * 0.08, -dr * 0.64, dr * 0.09, 0, Math.PI * 2);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();

    ctx.restore();
    ctx.restore();
  };

  const draw3DBumblebee = (ctx: CanvasRenderingContext2D, radius: number, t: number) => {
    ctx.save();
    ctx.translate(0, Math.sin(t * 8) * 3);

    const wingFlap = Math.sin(t * 28);
    ctx.save();
    ctx.scale(1, wingFlap * 0.7 + 0.3);
    ctx.beginPath();
    ctx.ellipse(-radius * 0.52, -radius * 0.3, radius * 0.42, radius * 0.25, -0.4, 0, Math.PI * 2);
    ctx.ellipse(radius * 0.52, -radius * 0.3, radius * 0.42, radius * 0.25, 0.4, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(240, 249, 255, 0.88)';
    ctx.fill();
    ctx.restore();

    ctx.beginPath();
    ctx.ellipse(0, 0, radius * 0.48, radius * 0.36, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#F59E0B';
    ctx.fill();

    ctx.strokeStyle = '#1F2937';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(-radius * 0.15, -radius * 0.32);
    ctx.lineTo(-radius * 0.15, radius * 0.32);
    ctx.moveTo(radius * 0.15, -radius * 0.32);
    ctx.lineTo(radius * 0.15, radius * 0.32);
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(radius * 0.32, radius * 0.25, 3.2, 0, Math.PI * 2);
    ctx.fillStyle = '#FDE047';
    ctx.fill();

    ctx.restore();
  };

  const updateAndDrawFlyingBees = (ctx: CanvasRenderingContext2D, plotSize: number) => {
    const nextBees: FlyingBee[] = [];
    for (const bee of flyingBeesRef.current) {
      bee.progress += bee.speed;

      const t = bee.progress;
      const linearX = bee.startX + (bee.targetX - bee.startX) * t;
      const linearY = bee.startY + (bee.targetY - bee.startY) * t;
      const arc = Math.sin(t * Math.PI) * bee.curveOffset;

      bee.curX = linearX + arc * 0.5;
      bee.curY = linearY - Math.abs(arc);

      if (Math.random() < 0.6) {
        particlesRef.current.push({
          x: bee.curX,
          y: bee.curY,
          vx: (Math.random() - 0.5) * 1.5,
          vy: (Math.random() - 0.5) * 1.5,
          radius: 2,
          color: '#FDE047',
          alpha: 1,
          life: 0,
          maxLife: 20,
          rotation: 0,
          rotSpeed: 0,
          kind: 'GOLD_SPARKLE',
        });
      }

      ctx.save();
      ctx.translate(bee.curX, bee.curY);
      draw3DBumblebee(ctx, plotSize * 0.3, timeRef.current);
      ctx.restore();

      if (bee.progress < 1.0) {
        nextBees.push(bee);
      } else {
        shockwavesRef.current.push({
          x: bee.targetX,
          y: bee.targetY,
          radius: plotSize * 0.15,
          maxRadius: plotSize * 0.7,
          color: '#FEF08A',
          alpha: 0.9,
          life: 0,
          maxLife: 20,
        });
      }
    }
    flyingBeesRef.current = nextBees;
  };

  const updateAndDrawShockwaves = (ctx: CanvasRenderingContext2D) => {
    const nextRings: NectarShockwave[] = [];
    for (const sw of shockwavesRef.current) {
      sw.life++;
      const u = sw.life / sw.maxLife;
      const curRad = sw.radius + (sw.maxRadius - sw.radius) * u;
      const alpha = Math.max(0, sw.alpha * (1 - u));

      ctx.save();
      ctx.beginPath();
      ctx.arc(sw.x, sw.y, curRad, 0, Math.PI * 2);
      ctx.strokeStyle = sw.color;
      ctx.lineWidth = 3 * (1 - u);
      ctx.globalAlpha = alpha;
      ctx.stroke();
      ctx.restore();

      if (sw.life < sw.maxLife) {
        nextRings.push(sw);
      }
    }
    shockwavesRef.current = nextRings;
  };

  const updateAndDrawParticles = (ctx: CanvasRenderingContext2D) => {
    const nextParticles: BotanicalParticle[] = [];
    for (const p of particlesRef.current) {
      p.life++;
      p.x += p.vx;
      p.y += p.vy;
      p.vy += p.kind === 'POLLEN' || p.kind === 'GOLD_SPARKLE' ? 0.03 : 0.11;
      p.rotation += p.rotSpeed;
      p.alpha = Math.max(0, 1 - p.life / p.maxLife);

      if (p.life < p.maxLife) {
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rotation);
        ctx.globalAlpha = p.alpha;

        if (p.kind === 'POLLEN' || p.kind === 'GOLD_SPARKLE') {
          ctx.beginPath();
          ctx.arc(0, 0, p.radius, 0, Math.PI * 2);
          ctx.fillStyle = p.color;
          ctx.shadowColor = '#FDE047';
          ctx.shadowBlur = 4;
          ctx.fill();
        } else if (p.kind === 'WATER') {
          ctx.beginPath();
          ctx.arc(0, 0, p.radius, 0, Math.PI * 2);
          ctx.fillStyle = p.color;
          ctx.fill();
        } else {
          ctx.beginPath();
          ctx.ellipse(0, 0, p.radius, p.radius * 0.55, 0, 0, Math.PI * 2);
          ctx.fillStyle = p.color;
          ctx.fill();
        }

        ctx.restore();
        nextParticles.push(p);
      }
    }
    particlesRef.current = nextParticles;
  };

  const updateAndDrawBanners = (ctx: CanvasRenderingContext2D) => {
    const nextBanners: FloatingBanner[] = [];
    for (const b of bannersRef.current) {
      b.life++;
      b.y -= b.isJubilation ? 0.55 : 0.95;
      const progress = b.life / b.maxLife;
      b.alpha = progress > 0.72 ? Math.max(0, (1 - progress) / 0.28) : 1;

      if (b.life < b.maxLife) {
        ctx.save();
        if (b.isJubilation) {
          const popScale = progress < 0.16 ? 0.65 + (progress / 0.16) * 0.45 : 1.1;
          ctx.translate(b.x, b.y);
          ctx.scale(popScale, popScale);
          ctx.font = '800 32px "Fraunces", Georgia, serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.globalAlpha = b.alpha;
          ctx.lineJoin = 'round';
          ctx.lineWidth = 7;
          ctx.strokeStyle = '#3B220B';
          ctx.strokeText(b.text, 0, 0);

          const textGrad = ctx.createLinearGradient(0, -18, 0, 18);
          textGrad.addColorStop(0, '#FFFDF0');
          textGrad.addColorStop(0.55, '#FCD34D');
          textGrad.addColorStop(1, '#E08E26');
          ctx.fillStyle = textGrad;
          ctx.fillText(b.text, 0, 0);
        } else {
          ctx.font = '800 15px "Plus Jakarta Sans", system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.globalAlpha = b.alpha;
          ctx.lineWidth = 4;
          ctx.strokeStyle = 'rgba(26, 14, 7, 0.85)';
          ctx.strokeText(b.text, b.x, b.y);
          ctx.fillStyle = b.color;
          ctx.fillText(b.text, b.x, b.y);
        }
        ctx.restore();
        nextBanners.push(b);
      }
    }
    bannersRef.current = nextBanners;
  };

  const frameBorderColor =
    session.level.world === 4
      ? 'border-[#3B8B7C]'
      : session.level.world === 5
      ? 'border-[#E5AF41]'
      : session.level.world === 3
      ? 'border-[#A24E42]'
      : session.level.world === 2
      ? 'border-[#C68E45]'
      : 'border-[#9D6B43]';

  return (
    <div
      ref={containerRef}
      style={{
        backgroundImage: `url(${CEDAR_FRAME_SRC})`,
        backgroundSize: 'cover',
        backgroundPosition: 'center',
      }}
      className={`relative flex-1 w-full h-full min-h-0 max-w-[540px] mx-auto select-none touch-none rounded-3xl p-2.5 bg-[#684124] shadow-[0_18px_38px_rgba(12,16,10,0.45)] border-[3px] ${frameBorderColor}`}
    >
      {/* Antiqued Brass Corner Studs */}
      <div className="absolute top-2.5 left-2.5 w-2 h-2 rounded-full bg-[#E5AF41] shadow-xs pointer-events-none" />
      <div className="absolute top-2.5 right-2.5 w-2 h-2 rounded-full bg-[#E5AF41] shadow-xs pointer-events-none" />
      <div className="absolute bottom-2.5 left-2.5 w-2 h-2 rounded-full bg-[#E5AF41] shadow-xs pointer-events-none" />
      <div className="absolute bottom-2.5 right-2.5 w-2 h-2 rounded-full bg-[#E5AF41] shadow-xs pointer-events-none" />

      <canvas
        ref={canvasRef}
        className="w-full h-full block cursor-pointer rounded-2xl bg-[#3A2315] shadow-inner"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerCancel}
      />
    </div>
  );
};
