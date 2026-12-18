;;; ============================================================================
;;;  PORTICO3D.LSP   (version 2.0 - Unidad II)
;;;  Generador parametrico de porticos de acero en 3D para AutoCAD
;;;  Curso: Programacion Aplicada - Escuela Profesional de Ingenieria Civil
;;;  Universidad Nacional del Santa
;;;
;;;  Evolucion del producto de la Unidad I (PORTICO2D): el portico plano se
;;;  convierte en un sistema porticado espacial completo.
;;;
;;;  COMANDOS
;;;    PORTICO3D   Abre la interfaz modular (3 modulos), valida, analiza,
;;;                verifica y dibuja el modelo 3D con solidos de acero.
;;;    P3DR        Regenera el modelo con la ultima configuracion (sin dialogo).
;;;    P3DINFO     Selecciona un solido y muestra ID, perfil, longitud y
;;;                relacion de utilizacion guardados en sus datos extendidos.
;;;    P3DBORRAR   Elimina todo lo dibujado por el programa (capas P3D-*).
;;;    P3DDEMO     Genera el caso de estudio sin dialogo (nave 18 x 24 m).
;;;
;;;  FLUJO GENERAL
;;;    1. Captura (DCL modular) y validacion (reglas R-01 a R-24).
;;;    2. Motor geometrico: nudos y barras en coordenadas X, Y, Z.
;;;         Nave: el portico plano se replica a lo largo del eje Y y se
;;;         completa con correas, amarres, cumbrera, arriostres, tensores,
;;;         hastiales, placas base, pernos y pedestales.
;;;         Edificio: reticula espacial de pilares, vigas principales,
;;;         vigas secundarias, viguetas y arriostres por nivel.
;;;    3. Analisis matricial de rigidez de cada portico tipo (3 GDL/nudo)
;;;       y verificacion AISC 360-22 LRFD de todas las familias de barras.
;;;    4. Autodimensionado opcional (perfil siguiente de la misma serie).
;;;    5. Modelado de solidos: seccion real -> region -> extrusion ->
;;;       matriz de transformacion 4x4 (cosenos directores) -> posicion final.
;;;    6. Capas, colores por utilizacion, ejes, cotas, cuadro de metrado,
;;;       reporte CSV y memoria TXT.
;;;
;;;  UNIDADES DE CALCULO: kN, m, kPa.   Archivo en ASCII (sin tildes).
;;; ============================================================================

(vl-load-com)

;;; ------------------------------------------------------------ CONSTANTES
(setq *p3d-ver*  "2.0")
(setq *p3d-E*    2.0e8)        ; modulo de elasticidad del acero (kPa)
(setq *p3d-g*    9.81)         ; gravedad (m/s2)
(setq *p3d-tol*  1.0e-6)       ; tolerancia geometrica (m)
(setq *p3d-app*  "P3D")        ; aplicacion registrada para datos extendidos

;; Catalogo: (nombre tipo d bf tw tf A Ix Zx rx ry masa Iy Sx)
;;   mm mm mm mm cm2 cm4 cm3 cm cm kg/m cm4 cm3   (valores nominales)
;;   tipo: "I" doble T, "C" canal, "L" angulo (ry = radio minimo), "R" barra
(setq *p3d-cat*
 '(("IPE 160" "I" 160.0  82.0  5.0  7.4  20.1   869.0  123.9  6.58 1.84  15.8   68.3  108.7)
   ("IPE 180" "I" 180.0  91.0  5.3  8.0  23.9  1317.0  166.4  7.42 2.05  18.8  100.9  146.3)
   ("IPE 200" "I" 200.0 100.0  5.6  8.5  28.5  1943.0  220.6  8.26 2.24  22.4  142.4  194.3)
   ("IPE 220" "I" 220.0 110.0  5.9  9.2  33.4  2772.0  285.4  9.11 2.48  26.2  204.9  252.0)
   ("IPE 240" "I" 240.0 120.0  6.2  9.8  39.1  3892.0  366.6  9.97 2.69  30.7  283.6  324.3)
   ("IPE 270" "I" 270.0 135.0  6.6 10.2  45.9  5790.0  484.0 11.23 3.02  36.1  419.9  428.9)
   ("IPE 300" "I" 300.0 150.0  7.1 10.7  53.8  8356.0  628.4 12.46 3.35  42.2  603.8  557.1)
   ("IPE 360" "I" 360.0 170.0  8.0 12.7  72.7 16270.0 1019.0 14.95 3.79  57.1 1043.0  903.6)
   ("IPE 400" "I" 400.0 180.0  8.6 13.5  84.5 23130.0 1307.0 16.55 3.95  66.3 1318.0 1156.0)
   ("IPE 450" "I" 450.0 190.0  9.4 14.6  98.8 33740.0 1702.0 18.48 4.12  77.6 1676.0 1500.0)
   ("IPE 500" "I" 500.0 200.0 10.2 16.0 116.0  48200.0 2194.0 20.43 4.31  90.7 2142.0 1928.0)
   ("IPE 550" "I" 550.0 210.0 11.1 17.2 134.0  67120.0 2787.0 22.35 4.45 106.0 2668.0 2441.0)
   ("IPE 600" "I" 600.0 220.0 12.0 19.0 156.0  92080.0 3512.0 24.30 4.66 122.0 3387.0 3069.0)
   ("HEA 140" "I" 133.0 140.0  5.5  8.5  31.4  1033.0  173.5  5.73 3.52  24.7  389.3  155.4)
   ("HEA 160" "I" 152.0 160.0  6.0  9.0  38.8  1673.0  245.1  6.57 3.98  30.4  615.6  220.1)
   ("HEA 180" "I" 171.0 180.0  6.0  9.5  45.3  2510.0  324.9  7.45 4.52  35.5  924.6  293.6)
   ("HEA 200" "I" 190.0 200.0  6.5 10.0  53.8  3692.0  429.5  8.28 4.98  42.3 1336.0  388.6)
   ("HEA 240" "I" 230.0 240.0  7.5 12.0  76.8  7763.0  744.6 10.05 6.00  60.3 2769.0  675.1)
   ("HEA 300" "I" 290.0 300.0  8.5 14.0 112.5 18260.0 1383.0 12.74 7.49  88.3 6310.0 1260.0)
   ("HEB 160" "I" 160.0 160.0  8.0 13.0  54.3  2492.0  354.0  6.78 4.05  42.6  889.2  311.5)
   ("HEB 180" "I" 180.0 180.0  8.5 14.0  65.3  3831.0  481.4  7.66 4.57  51.2 1363.0  425.7)
   ("HEB 200" "I" 200.0 200.0  9.0 15.0  78.1  5696.0  642.5  8.54 5.07  61.3 2003.0  569.6)
   ("HEB 220" "I" 220.0 220.0  9.5 16.0  91.0  8091.0  827.0  9.43 5.59  71.5 2843.0  735.5)
   ("HEB 240" "I" 240.0 240.0 10.0 17.0 106.0 11260.0 1053.0 10.31 6.08  83.2 3923.0  938.3)
   ("HEB 260" "I" 260.0 260.0 10.0 17.5 118.4 14920.0 1283.0 11.22 6.58  93.0 5135.0 1148.0)
   ("HEB 300" "I" 300.0 300.0 11.0 19.0 149.1 25170.0 1869.0 12.99 7.58 117.0 8563.0 1678.0)
   ("HEB 340" "I" 340.0 300.0 12.0 21.5 170.9 36660.0 2408.0 14.65 7.53 134.0 9690.0 2156.0)
   ("UPN 100" "C" 100.0  50.0  6.0  8.5  13.5   206.0   49.0  3.91 1.47  10.6   29.3   41.2)
   ("UPN 120" "C" 120.0  55.0  7.0  9.0  17.0   364.0   72.6  4.62 1.59  13.4   43.2   60.7)
   ("UPN 140" "C" 140.0  60.0  7.0 10.0  20.4   605.0  103.0  5.45 1.75  16.0   62.7   86.4)
   ("UPN 160" "C" 160.0  65.0  7.5 10.5  24.0   925.0  138.0  6.21 1.89  18.8   85.3  116.0)
   ("UPN 200" "C" 200.0  75.0  8.5 11.5  32.2  1910.0  228.0  7.70 2.14  25.3  148.0  191.0)
   ("C 150x50x3" "C" 150.0  50.0  3.0  3.0   8.1   255.0   40.0  5.61 1.65   6.4   22.0   34.0)
   ("C 200x50x3" "C" 200.0  50.0  3.0  3.0   9.6   498.0   59.0  7.20 1.54   7.5   23.0   49.8)
   ("L 50x50x5"    "L"  50.0  50.0  5.0  5.0   4.80   11.0  0.0 1.51 0.98  3.77   11.0  0.0)
   ("L 60x60x6"    "L"  60.0  60.0  6.0  6.0   6.91   22.8  0.0 1.82 1.17  5.42   22.8  0.0)
   ("L 70x70x7"    "L"  70.0  70.0  7.0  7.0   9.40   42.4  0.0 2.12 1.37  7.38   42.4  0.0)
   ("L 80x80x8"    "L"  80.0  80.0  8.0  8.0  12.30   72.2  0.0 2.42 1.55  9.63   72.2  0.0)
   ("L 90x90x8"    "L"  90.0  90.0  8.0  8.0  13.90  104.0  0.0 2.74 1.76 10.90  104.0  0.0)
   ("L 100x100x10" "L" 100.0 100.0 10.0 10.0  19.20  177.0  0.0 3.04 1.95 15.10  177.0  0.0)
   ("BR 12" "R" 12.0 12.0 0.0 0.0 1.131 0.102 0.0 0.300 0.300 0.888 0.102 0.0)
   ("BR 16" "R" 16.0 16.0 0.0 0.0 2.011 0.322 0.0 0.400 0.400 1.580 0.322 0.0)
   ("BR 20" "R" 20.0 20.0 0.0 0.0 3.142 0.785 0.0 0.500 0.500 2.470 0.785 0.0)
   ("BR 25" "R" 25.0 25.0 0.0 0.0 4.909 1.917 0.0 0.625 0.625 3.850 1.917 0.0)))

;; Aceros: (nombre Fy Fu) en MPa
(setq *p3d-aceros* '(("ASTM A36" 250.0 400.0) ("ASTM A572 Gr50" 345.0 450.0)
                     ("ASTM A992" 345.0 450.0) ("EN S275" 275.0 430.0)
                     ("EN S355" 355.0 490.0)))

(setq *p3d-tipos*  '("Nave industrial a dos aguas" "Edificio aporticado multinivel"))
(setq *p3d-normas* '("E.090 + AISC 360-22 (LRFD)" "AISC 360-22 (LRFD) + ASCE 7-22"))
(setq *p3d-unid*   '(("Metros" 1.0) ("Centimetros" 100.0) ("Milimetros" 1000.0)))
(setq *p3d-ntens*  '("0 (sin tensores)" "1 (centro del vano)" "2 (tercios del vano)"))
(setq *p3d-pernos* '(("5/8 pulg" 15.9) ("3/4 pulg" 19.1) ("7/8 pulg" 22.2) ("1 pulg" 25.4)))
;; E.030: zona -> Z ; suelo (S0..S3) por zona
(setq *p3d-zonas*  '(("Zona 1  (Z = 0.10)" 0.10 (0.80 1.00 1.60 2.00))
                     ("Zona 2  (Z = 0.25)" 0.25 (0.80 1.00 1.20 1.40))
                     ("Zona 3  (Z = 0.35)" 0.35 (0.80 1.00 1.15 1.20))
                     ("Zona 4  (Z = 0.45)" 0.45 (0.80 1.00 1.05 1.10))))
(setq *p3d-suelos* '("S0  Roca dura" "S1  Roca o suelo rigido" "S2  Suelo intermedio" "S3  Suelo blando"))
(setq *p3d-usos*   '(("A  Esencial (U = 1.5)" 1.5) ("B  Importante (U = 1.3)" 1.3) ("C  Comun (U = 1.0)" 1.0)))
(setq *p3d-sist*   '(("Porticos ordinarios OMF (R0 = 4)" 4.0) ("Porticos intermedios IMF (R0 = 5)" 5.0)
                     ("Porticos especiales SMF (R0 = 8)" 8.0) ("Arriostr. concentricos OCBF (R0 = 4)" 4.0)
                     ("Arriostr. concentricos SCBF (R0 = 7)" 7.0)))
(setq *p3d-arr*    '("Crujias extremas" "Todas las crujias" "Crujias alternas" "Sin arriostramiento"))
(setq *p3d-arrt*   '("Cruz de San Andres (X)" "Diagonal simple"))
(setq *p3d-flecha* '(("L / 180" 180.0) ("L / 240" 240.0) ("L / 360" 360.0)))
;; Combinaciones LRFD: (nombre fD fL fW fE)
(setq *p3d-combos* '(("1.4D" 1.4 0.0 0.0 0.0) ("1.2D+1.6L" 1.2 1.6 0.0 0.0)
                     ("1.2D+1.0W+0.5L" 1.2 0.5 1.0 0.0) ("0.9D+1.0W" 0.9 0.0 1.0 0.0)
                     ("1.2D+1.0E+0.5L" 1.2 0.5 0.0 1.0) ("0.9D+1.0E" 0.9 0.0 0.0 1.0)))

;; Capas: (tipo capa color)
(setq *p3d-capas*
 '(("PILAR"     "P3D-PILARES"           4) ("VIGA"      "P3D-VIGAS"            2)
   ("VOLADO"    "P3D-VOLADOS"          40) ("CORREA"    "P3D-CORREAS"          8)
   ("AMARRE"    "P3D-AMARRES"           3) ("CUMBRERA"  "P3D-CUMBRERA"        94)
   ("ARR-TECHO" "P3D-ARRIOSTRE-TECHO"   1) ("ARR-PARED" "P3D-ARRIOSTRE-PARED" 10)
   ("TENSOR"    "P3D-TENSORES"          9) ("HASTIAL"   "P3D-HASTIALES"        5)
   ("VIGA-SEC"  "P3D-VIGAS-SEC"        30) ("VIGUETA"   "P3D-VIGUETAS"         8)))
(setq *p3d-capas-aux*
 '(("P3D-PLACAS" 252) ("P3D-PERNOS" 7) ("P3D-PEDESTALES" 254) ("P3D-EJES" 1)
   ("P3D-COTAS" 2) ("P3D-TEXTO" 7) ("P3D-ANALITICO" 6) ("P3D-NUDOS" 6) ("P3D-CUADRO" 7)))
;; Prefijos de identificacion por tipo
(setq *p3d-pref*
 '(("PILAR" . "P") ("VIGA" . "V") ("VOLADO" . "O") ("CORREA" . "C") ("AMARRE" . "A")
   ("CUMBRERA" . "K") ("ARR-TECHO" . "DT") ("ARR-PARED" . "DP") ("TENSOR" . "T")
   ("HASTIAL" . "H") ("VIGA-SEC" . "S") ("VIGUETA" . "J")))
;; Rol de perfil por tipo de barra
(setq *p3d-rol*
 '(("PILAR" . "pilar") ("VIGA" . "viga") ("VOLADO" . "viga") ("CORREA" . "correa")
   ("VIGUETA" . "correa") ("AMARRE" . "amarre") ("CUMBRERA" . "amarre") ("VIGA-SEC" . "amarre")
   ("ARR-TECHO" . "diag") ("ARR-PARED" . "diag") ("TENSOR" . "tensor") ("HASTIAL" . "hastial")))
;; Familias admisibles por rol (tipos del catalogo)
(setq *p3d-famrol*
 '(("pilar" "I") ("viga" "I") ("amarre" "I" "C") ("correa" "C" "I")
   ("diag" "L" "R") ("tensor" "R") ("hastial" "I")))

;;; ------------------------------------------------------- PARAMETROS (texto)
(setq *p3d-def*
 '(("nombre" . "NAVE-3D-01") ("autor" . "") ("tipo" . "0") ("norma" . "0") ("unid" . "0")
   ("acero" . "4") ("pilar" . "HEB 200") ("viga" . "IPE 400") ("amarre" . "HEA 140")
   ("correa" . "C 150x50x3") ("diag" . "BR 20") ("tensor" . "BR 16") ("hastial" . "IPE 240")
   ("luces" . "18") ("npor" . "5") ("sep" . "6.0") ("vanosy" . "6,6") ("h" . "7.0")
   ("pend" . "10") ("alero" . "1.5") ("npis" . "3") ("hpis" . "3.3") ("sepc" . "1.5")
   ("ntens" . "1") ("cumb" . "1") ("amar" . "1") ("hast" . "1") ("sh" . "6.0")
   ("placa" . "1") ("ped" . "1") ("perno" . "1") ("hped" . "0.6")
   ("apoyo" . "E") ("cm" . "0.30") ("cv" . "0.60") ("viento" . "0.90") ("zona" . "2")
   ("suelo" . "2") ("uso" . "2") ("sist" . "0") ("arr" . "0") ("arrtipo" . "0")
   ("lb" . "1.5") ("k" . "2.0") ("flecha" . "1") ("auto" . "0") ("color" . "0")
   ("cotas" . "1") ("analit" . "1") ("rep" . "1") ("iso" . "1")))

(if (not *p3d-par*) (setq *p3d-par* (mapcar '(lambda (x) (cons (car x) (cdr x))) *p3d-def*)))

;;; ============================================================================
;;;  1. UTILIDADES GENERALES
;;; ============================================================================
(defun p3d-s (k / v) (setq v (cdr (assoc k *p3d-par*))) (if v v (cdr (assoc k *p3d-def*))))
(defun p3d-n (k) (atof (p3d-s k)))
(defun p3d-i (k) (atoi (p3d-s k)))
(defun p3d-on (k) (= (p3d-s k) "1"))
(defun p3d-set (k v)
  (if (assoc k *p3d-par*)
    (setq *p3d-par* (subst (cons k v) (assoc k *p3d-par*) *p3d-par*))
    (setq *p3d-par* (cons (cons k v) *p3d-par*))))
(defun p3d-f (x n) (rtos x 2 n))
(defun p3d-sum (l / s) (setq s 0.0) (foreach x l (setq s (+ s x))) s)
(defun p3d-max (l) (if l (apply 'max l) 0.0))
(defun p3d-ceil (x) (if (equal x (fix x) 1e-9) (fix x) (1+ (fix x))))
(defun p3d-pad (n w / s) (setq s (itoa n)) (while (< (strlen s) w) (setq s (strcat "0" s))) s)
(defun p3d-nth-safe (i l d) (if (and i (>= i 0) (< i (length l))) (nth i l) d))
(defun p3d-uf () (cadr (p3d-nth-safe (p3d-i "unid") *p3d-unid* '("Metros" 1.0))))
(defun p3d-acero () (p3d-nth-safe (p3d-i "acero") *p3d-aceros* (last *p3d-aceros*)))
(defun p3d-fy () (* 1000.0 (cadr (p3d-acero))))      ; kPa
(defun p3d-fu () (* 1000.0 (caddr (p3d-acero))))     ; kPa
(defun p3d-nave-p () (= (p3d-s "tipo") "0"))

;; Separa un texto por comas o punto y coma; admite la forma "n*L"
(defun p3d-split (str / r tok i c)
  (setq r nil tok "" i 1)
  (while (<= i (strlen str))
    (setq c (substr str i 1))
    (if (member c '("," ";"))
      (setq r (cons tok r) tok "")
      (if (/= c " ") (setq tok (strcat tok c))))
    (setq i (1+ i)))
  (reverse (cons tok r)))
(defun p3d-luces (str / r pos n v)
  (setq r nil)
  (foreach tok (p3d-split str)
    (if (/= tok "")
      (if (setq pos (vl-string-search "*" tok))
        (progn (setq n (atoi (substr tok 1 pos)) v (atof (substr tok (+ pos 2))))
               (repeat (max n 0) (setq r (cons v r))))
        (setq r (cons (atof tok) r)))))
  (reverse r))
(defun p3d-acum (l / s r) (setq s 0.0 r (list 0.0)) (foreach x l (setq s (+ s x) r (cons s r))) (reverse r))
(defun p3d-uniq (l / r) ; ordena y elimina repetidos con tolerancia
  (setq r nil)
  (foreach x (vl-sort l '<) (if (or (null r) (> (abs (- x (car r))) 1e-6)) (setq r (cons x r))))
  (reverse r))
(defun p3d-num-p (s / v) (and (= (type s) 'STR) (setq v (distof s 2)) v))
(defun p3d-int-p (s) (and (p3d-num-p s) (equal (atof s) (fix (atof s)) 1e-9)))

;;; ------------------------------------------------------- algebra vectorial
(defun p3d-v+ (a b) (mapcar '+ a b))
(defun p3d-v- (a b) (mapcar '- a b))
(defun p3d-vx (a k) (mapcar '(lambda (x) (* x k)) a))
(defun p3d-dot (a b) (apply '+ (mapcar '* a b)))
(defun p3d-cross (a b)
  (list (- (* (cadr a) (caddr b)) (* (caddr a) (cadr b)))
        (- (* (caddr a) (car b)) (* (car a) (caddr b)))
        (- (* (car a) (cadr b)) (* (cadr a) (car b)))))
(defun p3d-norm (a) (sqrt (p3d-dot a a)))
(defun p3d-unit (a / n) (setq n (p3d-norm a)) (if (> n 1e-12) (p3d-vx a (/ 1.0 n)) a))
(defun p3d-dist (a b) (p3d-norm (p3d-v- b a)))

;; Triedro local de una barra (Gram-Schmidt):
;;   e3 = eje de la barra ; e2 = direccion del peralte (vref ortogonalizado)
;;   e1 = e2 x e3  (direccion del ala)
(defun p3d-triedro (p1 p2 vref / e3 e2 e1)
  (setq e3 (p3d-unit (p3d-v- p2 p1)))
  (if (< (p3d-norm (p3d-cross e3 vref)) 1e-6)   ; vref paralelo al eje
    (setq vref (if (< (abs (caddr e3)) 0.9) '(0.0 0.0 1.0) '(1.0 0.0 0.0))))
  (setq e2 (p3d-unit (p3d-v- vref (p3d-vx e3 (p3d-dot vref e3)))))
  (setq e1 (p3d-cross e2 e3))
  (list e1 e2 e3))

;; Matriz homogenea 4x4: columnas e1 e2 e3 y traslacion p1 (escalada por uf)
(defun p3d-matriz (p1 tri uf / e1 e2 e3)
  (setq e1 (car tri) e2 (cadr tri) e3 (caddr tri))
  (list (list (car e1)   (car e2)   (car e3)   (* uf (car p1)))
        (list (cadr e1)  (cadr e2)  (cadr e3)  (* uf (cadr p1)))
        (list (caddr e1) (caddr e2) (caddr e3) (* uf (caddr p1)))
        (list 0.0 0.0 0.0 1.0)))

;;; ------------------------------------------------------- catalogo
(defun p3d-perfil (nom) (assoc nom *p3d-cat*))
(defun p3d-pp (rec k) ; propiedad por nombre
  (nth (cdr (assoc k '(("tipo" . 1) ("d" . 2) ("bf" . 3) ("tw" . 4) ("tf" . 5) ("A" . 6)
                       ("Ix" . 7) ("Zx" . 8) ("rx" . 9) ("ry" . 10) ("masa" . 11)
                       ("Iy" . 12) ("Sx" . 13)))) rec))
(defun p3d-serie (nom / p) (setq p (vl-string-search " " nom)) (if p (substr nom 1 p) nom))
(defun p3d-rec-rol (rol) (p3d-perfil (p3d-s rol)))
(defun p3d-d-rol (rol / r) (setq r (p3d-rec-rol rol)) (if r (/ (p3d-pp r "d") 1000.0) 0.2))
(defun p3d-lista-rol (rol / fams r)
  (setq fams (cdr (assoc rol *p3d-famrol*)) r nil)
  (foreach p *p3d-cat* (if (member (cadr p) fams) (setq r (cons (car p) r))))
  (reverse r))
;; Perfil siguiente (mas pesado) de la misma serie
(defun p3d-sig (nom / ser m best bm)
  (setq ser (p3d-serie nom) m (p3d-pp (p3d-perfil nom) "masa") best nil bm 1e9)
  (foreach p *p3d-cat*
    (if (and (= (p3d-serie (car p)) ser) (> (p3d-pp p "masa") (+ m 1e-6)) (< (p3d-pp p "masa") bm))
      (setq best (car p) bm (p3d-pp p "masa"))))
  best)

;;; ============================================================================
;;;  2. VALIDACION DE ENTRADAS (reglas R-01 a R-24)
;;;     Devuelve lista de (modulo . mensaje). Modulo 1, 2 o 3.
;;; ============================================================================
(defun p3d-rango (k lo hi / v)
  (and (p3d-num-p (p3d-s k)) (setq v (p3d-n k)) (>= v lo) (<= v hi)))

(defun p3d-validar ( / e luces w h nave)
  (setq e nil nave (p3d-nave-p))
  ;; ---- Modulo 1
  (if (or (= (p3d-s "nombre") "") (> (strlen (p3d-s "nombre")) 40))
    (setq e (cons '(1 . "R-01 Nombre del proyecto: 1 a 40 caracteres.") e)))
  (foreach r '("pilar" "viga" "amarre" "correa" "diag" "tensor" "hastial")
    (if (not (member (p3d-s r) (p3d-lista-rol r)))
      (setq e (cons (cons 1 (strcat "R-02 Perfil no valido para el rol '" r "'.")) e))))
  (if (not (p3d-nth-safe (p3d-i "acero") *p3d-aceros* nil))
    (setq e (cons '(1 . "R-03 Grado de acero inexistente en la tabla de materiales.") e)))
  ;; ---- Modulo 2
  (setq luces (p3d-luces (p3d-s "luces")))
  (cond ((or (null luces) (vl-some '(lambda (x) (or (< x 3.0) (> x 40.0))) luces))
         (setq e (cons '(2 . "R-04 Cada luz debe estar entre 3.0 y 40.0 m.") e)))
        ((> (p3d-sum luces) 120.0)
         (setq e (cons '(2 . "R-05 El ancho total no debe superar 120 m.") e))))
  (if nave
    (progn
      (if (not (and (p3d-int-p (p3d-s "npor")) (p3d-rango "npor" 2 30)))
        (setq e (cons '(2 . "R-06 Numero de porticos: entero entre 2 y 30.") e)))
      (if (not (p3d-rango "sep" 3.0 12.0))
        (setq e (cons '(2 . "R-07 Separacion entre porticos: 3.0 a 12.0 m.") e))))
    (if (vl-some '(lambda (x) (or (< x 3.0) (> x 12.0))) (p3d-luces (p3d-s "vanosy")))
      (setq e (cons '(2 . "R-14 Vanos en Y del edificio: 3.0 a 12.0 m.") e))))
  (if (not (p3d-rango "h" 2.5 20.0))
    (setq e (cons '(2 . "R-08 Altura de pilar: 2.5 a 20.0 m.") e))
    (if (and luces (< (p3d-n "h") (/ (p3d-max luces) 10.0)))
      (setq e (cons '(2 . "R-09 La altura debe ser al menos un decimo de la luz mayor.") e))))
  (if nave
    (progn
      (if (not (p3d-rango "pend" 0.0 30.0))
        (setq e (cons '(2 . "R-10 Pendiente de cubierta: 0 a 30 %.") e)))
      (if (not (and (p3d-rango "alero" 0.0 3.0) luces (<= (p3d-n "alero") (* 0.25 (apply 'min luces)))))
        (setq e (cons '(2 . "R-11 Alero volado: 0 a 3 m y no mayor que L/4.") e)))
      (if (not (p3d-rango "sepc" 0.6 3.0))
        (setq e (cons '(2 . "R-12 Separacion de correas: 0.6 a 3.0 m.") e)))
      (if (and (p3d-on "hast") (not (p3d-rango "sh" 3.0 12.0)))
        (setq e (cons '(2 . "R-13 Separacion de hastiales: 3.0 a 12.0 m.") e))))
    (progn
      (if (not (and (p3d-int-p (p3d-s "npis")) (p3d-rango "npis" 1 12)))
        (setq e (cons '(2 . "R-14 Numero de niveles: entero entre 1 y 12.") e)))
      (if (not (p3d-rango "hpis" 2.4 6.0))
        (setq e (cons '(2 . "R-14 Altura de entrepiso: 2.4 a 6.0 m.") e)))
      (if (not (p3d-rango "sepc" 0.6 3.0))
        (setq e (cons '(2 . "R-12 Separacion de viguetas: 0.6 a 3.0 m.") e)))))
  (if (and (p3d-on "ped") (not (p3d-rango "hped" 0.3 1.5)))
    (setq e (cons '(2 . "R-15 Altura de pedestal: 0.3 a 1.5 m.") e)))
  ;; ---- Modulo 3
  (if (not (p3d-rango "cm" 0.05 12.0)) (setq e (cons '(3 . "R-16 Carga permanente: 0.05 a 12 kN/m2.") e)))
  (if (not (p3d-rango "cv" 0.0 10.0))  (setq e (cons '(3 . "R-17 Carga viva: 0 a 10 kN/m2.") e)))
  (if (not (p3d-rango "viento" 0.0 3.0)) (setq e (cons '(3 . "R-18 Presion de viento: 0 a 3 kN/m2.") e)))
  (if (not (p3d-rango "lb" 0.3 20.0))  (setq e (cons '(3 . "R-19 Arriostre lateral Lb: 0.3 a 20 m.") e)))
  (if (not (p3d-rango "k" 0.5 2.5))    (setq e (cons '(3 . "R-20 Factor K: 0.5 a 2.5.") e)))
  (if (not (member (p3d-s "apoyo") '("E" "A")))
    (setq e (cons '(3 . "R-21 Condicion de apoyo no definida.") e)))
  (reverse e))

;; Advertencias (no bloquean): pendiente fuera de 5-15 %, K bajo para portico no arriostrado
(defun p3d-advertencias ( / w)
  (setq w nil)
  (if (and (p3d-nave-p) (p3d-num-p (p3d-s "pend")) (or (< (p3d-n "pend") 5.0) (> (p3d-n "pend") 15.0)))
    (setq w (cons "R-10a Pendiente fuera del rango habitual 5-15 % (se admite)." w)))
  (if (and (p3d-num-p (p3d-s "k")) (< (p3d-n "k") 1.0) (= (p3d-s "arr") "3"))
    (setq w (cons "R-20a K < 1.0 en estructura sin arriostrar: revisar estabilidad." w)))
  (reverse w))

(defun p3d-err-mod (errs m / r) (setq r nil) (foreach x errs (if (= (car x) m) (setq r (cons (cdr x) r)))) (reverse r))

;;; ============================================================================
;;;  3. MOTOR GEOMETRICO
;;;     Barra = (id tipo perfil p1 p2 vref ref)   p en metros (X, Y, Z)
;;;     ref = (tipo-portico . indice-barra-2D) para enlazar con el analisis.
;;; ============================================================================
(defun p3d-zr (x W h i) (+ h (* i (min x (- W x)))))   ; cota del dintel (ejes)

;; Portico plano (plano X-Z): (nudos barras)
;;   nudo  = (x z fijacion)   fijacion: 0 libre, 1 articulado, 2 empotrado
;;   barra = (tipo ni nj)
(defun p3d-frame2d ( / luces W i h a xs ch nod mem fx k ncol x)
  (setq luces (p3d-luces (p3d-s "luces")) W (p3d-sum luces)
        i (/ (p3d-n "pend") 100.0) h (p3d-n "h") a (p3d-n "alero")
        xs (p3d-acum luces) fx (if (= (p3d-s "apoyo") "E") 2 1))
  (setq ch (append xs (list (/ W 2.0))))
  (if (> a 1e-6) (setq ch (append (list (- a) (+ W a)) ch)))
  (setq ch (p3d-uniq ch) ncol (length xs) nod nil mem nil)
  (foreach x xs (setq nod (cons (list x 0.0 fx) nod)))
  (foreach x ch (setq nod (cons (list x (p3d-zr x W h i) 0) nod)))
  (setq nod (reverse nod))
  (setq k 0)
  (foreach x xs
    (setq mem (cons (list "PILAR" k (+ ncol (vl-position x ch))) mem) k (1+ k)))
  (setq k 0)
  (while (< k (1- (length ch)))
    (setq mem (cons (list (if (or (< (nth k ch) -1e-6) (> (nth (1+ k) ch) (+ W 1e-6))) "VOLADO" "VIGA")
                          (+ ncol k) (+ ncol k 1)) mem)
          k (1+ k)))
  (list nod (reverse mem)))

;; Lista de crujias arriostradas (indices de vano entre porticos)
(defun p3d-crujias-arr (nb / r j)
  (setq r nil)
  (cond ((= (p3d-s "arr") "0") (setq r (if (> nb 1) (list 0 (1- nb)) (list 0))))
        ((= (p3d-s "arr") "1") (setq j 0) (repeat nb (setq r (cons j r) j (1+ j))) (setq r (reverse r)))
        ((= (p3d-s "arr") "2") (setq j 0)
         (repeat nb (if (= (rem j 2) 0) (setq r (cons j r))) (setq j (1+ j)))
         (if (not (member (1- nb) r)) (setq r (cons (1- nb) r))) (setq r (reverse r))))
  (p3d-uniq (mapcar 'float r)))

(defun p3d-add (tipo p1 p2 vref ref)
  (if (> (p3d-dist p1 p2) 1e-4)
    (setq *p3d-tmp* (cons (list nil tipo (p3d-s (cdr (assoc tipo *p3d-rol*))) p1 p2 vref ref) *p3d-tmp*))))

(defun p3d-diag-x (pa pb pc pd tipo vref) ; pa-pb arriba/abajo de un panel; cruz o diagonal simple
  (p3d-add tipo pa pd vref nil)
  (if (= (p3d-s "arrtipo") "0") (p3d-add tipo pb pc vref nil)))

;; ------------------------------------------------------------------ NAVE
(defun p3d-geo-nave ( / fr nod mem luces W i h a s n ys j y ft k m p1 p2 xs dv dc da
                        nl nr npos xpos x z off lado xm sh nps xk L arrb keys xa xb za zb
                        sepc lh ls lado-xs ntens yt fracs)
  (setq fr (p3d-frame2d) nod (car fr) mem (cadr fr)
        luces (p3d-luces (p3d-s "luces")) W (p3d-sum luces) xs (p3d-acum luces)
        i (/ (p3d-n "pend") 100.0) h (p3d-n "h") a (p3d-n "alero")
        s (p3d-n "sep") n (p3d-i "npor") sepc (p3d-n "sepc")
        dv (p3d-d-rol "viga") dc (p3d-d-rol "correa") da (p3d-d-rol "amarre")
        ys nil j 0)
  (repeat n (setq ys (cons (* j s) ys) j (1+ j)))
  (setq ys (reverse ys) *p3d-tmp* nil)
  ;; 3.1 Porticos principales: extrusion topologica del portico plano en Y
  (setq j 0)
  (foreach y ys
    (setq ft (if (or (= j 0) (= j (1- n))) "E" "I") k 0)
    (foreach m mem
      (setq p1 (nth (cadr m) nod) p2 (nth (caddr m) nod))
      (p3d-add (car m) (list (car p1) y (cadr p1)) (list (car p2) y (cadr p2))
               (if (= (car m) "PILAR") '(1.0 0.0 0.0) '(0.0 0.0 1.0)) (cons ft k))
      (setq k (1+ k)))
    (setq j (1+ j)))
  ;; 3.2 Correas: sobre el ala superior del dintel, en ambos faldones
  (setq off (+ (/ dv 2.0) (/ dc 2.0)))
  (foreach lado '(-1 1)
    (setq lh (- (+ (/ W 2.0) a) 0.15) ls (* lh (sqrt (+ 1.0 (* i i))))
          npos (max 1 (p3d-ceil (/ ls sepc))) k 0 lado-xs nil)
    (repeat (1+ npos)
      (setq x (+ (- a) (* k (/ lh npos))))
      (setq lado-xs (cons (if (= lado -1) x (- W x)) lado-xs) k (1+ k)))
    (foreach x lado-xs
      (setq nl (p3d-unit (list (* lado i) 0.0 1.0))      ; normal del faldon
            z (p3d-zr x W h i))
      (setq j 0)
      (while (< j (1- n))
        (p3d-add "CORREA" (p3d-v+ (list x (nth j ys) z) (p3d-vx nl off))
                          (p3d-v+ (list x (nth (1+ j) ys) z) (p3d-vx nl off)) nl nil)
        (setq j (1+ j))))
    ;; 3.3 Tensores (templadores) entre la primera y la ultima correa del faldon
    (setq ntens (p3d-i "ntens"))
    (if (> ntens 0)
      (progn
        (setq fracs (if (= ntens 1) '(0.5) '(0.3333333 0.6666667)) j 0
              xa (car (reverse lado-xs)) xb (car lado-xs))
        (while (< j (1- n))
          (foreach f fracs
            (setq yt (+ (nth j ys) (* f s)))
            (p3d-add "TENSOR" (p3d-v+ (list xa yt (p3d-zr xa W h i)) (p3d-vx nl off))
                              (p3d-v+ (list xb yt (p3d-zr xb W h i)) (p3d-vx nl off)) '(0.0 1.0 0.0) nil))
          (setq j (1+ j))))))
  ;; 3.4 Vigas de amarre (cabeza de pilares extremos) y cumbrera
  (setq j 0)
  (while (< j (1- n))
    (if (p3d-on "amar")
      (foreach x (list 0.0 W)
        (setq z (- h (/ dv 2.0) (/ da 2.0)))
        (p3d-add "AMARRE" (list x (nth j ys) z) (list x (nth (1+ j) ys) z) '(0.0 0.0 1.0) nil)))
    (if (p3d-on "cumb")
      (progn
        (setq z (- (p3d-zr (/ W 2.0) W h i) (/ dv 2.0) (/ da 2.0)))
        (p3d-add "CUMBRERA" (list (/ W 2.0) (nth j ys) z) (list (/ W 2.0) (nth (1+ j) ys) z) '(0.0 0.0 1.0) nil)))
    (setq j (1+ j)))
  ;; 3.5 Arriostramientos de cubierta y de pared en las crujias elegidas
  (setq arrb (p3d-crujias-arr (1- n)) keys (p3d-uniq (append xs (list (/ W 2.0)))))
  (foreach jb (mapcar 'fix arrb)
    ;; cubierta: un panel por tramo entre puntos clave
    (setq k 0)
    (while (< k (1- (length keys)))
      (setq xa (nth k keys) xb (nth (1+ k) keys)
            za (+ (p3d-zr xa W h i) (/ dv 2.0)) zb (+ (p3d-zr xb W h i) (/ dv 2.0))
            nl (p3d-unit (list (if (< (/ (+ xa xb) 2.0) (/ W 2.0)) (- i) i) 0.0 1.0)))
      (p3d-diag-x (list xa (nth jb ys) za) (list xb (nth jb ys) zb)
                  (list xa (nth (1+ jb) ys) za) (list xb (nth (1+ jb) ys) zb) "ARR-TECHO" nl)
      (setq k (1+ k)))
    ;; paredes laterales (lineas de pilares extremos)
    (foreach x (list 0.0 W)
      (p3d-diag-x (list x (nth jb ys) 0.30) (list x (nth jb ys) (- h (/ dv 2.0)))
                  (list x (nth (1+ jb) ys) 0.30) (list x (nth (1+ jb) ys) (- h (/ dv 2.0)))
                  "ARR-PARED" '(1.0 0.0 0.0))))
  ;; 3.6 Columnas de hastial en fachadas frontal y posterior
  (if (p3d-on "hast")
    (foreach y (list (car ys) (last ys))
      (setq k 0)
      (while (< k (1- (length xs)))
        (setq L (- (nth (1+ k) xs) (nth k xs)) sh (p3d-n "sh") nps (1- (p3d-ceil (/ L sh))) m 1)
        (repeat (max nps 0)
          (setq x (+ (nth k xs) (* m (/ L (1+ nps)))))
          (p3d-add "HASTIAL" (list x y 0.0) (list x y (- (p3d-zr x W h i) (/ dv 2.0))) '(0.0 1.0 0.0) nil)
          (setq m (1+ m)))
        (setq k (1+ k)))))
  (p3d-numerar (reverse *p3d-tmp*)))

;; ------------------------------------------------------------------ EDIFICIO
(defun p3d-geo-edif ( / luces vy xs ys np h hp zs lv z0 z1 x y j k dv dc sepc arrb nb xpos L m nps zj)
  (setq luces (p3d-luces (p3d-s "luces")) vy (p3d-luces (p3d-s "vanosy"))
        xs (p3d-acum luces) ys (p3d-acum vy) np (p3d-i "npis") h (p3d-n "h") hp (p3d-n "hpis")
        dv (p3d-d-rol "viga") dc (p3d-d-rol "correa") sepc (p3d-n "sepc") *p3d-tmp* nil zs (list 0.0) lv 1)
  (repeat np (setq zs (cons (+ h (* (- lv 1) hp)) zs) lv (1+ lv)))
  (setq zs (reverse zs))
  (setq lv 1)
  (repeat np
    (setq z0 (nth (1- lv) zs) z1 (nth lv zs))
    ;; pilares del nivel
    (foreach x xs (foreach y ys (p3d-add "PILAR" (list x y z0) (list x y z1) '(1.0 0.0 0.0) nil)))
    ;; vigas principales (X) y secundarias (Y)
    (foreach y ys
      (setq k 0)
      (while (< k (1- (length xs)))
        (p3d-add "VIGA" (list (nth k xs) y z1) (list (nth (1+ k) xs) y z1) '(0.0 0.0 1.0) nil) (setq k (1+ k))))
    (foreach x xs
      (setq j 0)
      (while (< j (1- (length ys)))
        (p3d-add "VIGA-SEC" (list x (nth j ys) z1) (list x (nth (1+ j) ys) z1) '(0.0 0.0 1.0) nil) (setq j (1+ j))))
    ;; viguetas paralelas a Y, enrasadas por la cara superior de la viga principal
    (setq zj (+ z1 (/ (- dv dc) 2.0)) k 0)
    (while (< k (1- (length xs)))
      (setq L (- (nth (1+ k) xs) (nth k xs)) nps (1- (p3d-ceil (/ L sepc))) m 1)
      (repeat (max nps 0)
        (setq x (+ (nth k xs) (* m (/ L (1+ nps)))) j 0)
        (while (< j (1- (length ys)))
          (p3d-add "VIGUETA" (list x (nth j ys) zj) (list x (nth (1+ j) ys) zj) '(0.0 0.0 1.0) nil) (setq j (1+ j)))
        (setq m (1+ m)))
      (setq k (1+ k)))
    ;; arriostres verticales: lineas extremas en X (fachadas laterales) y en Y (frontales)
    (setq arrb (p3d-crujias-arr (1- (length ys))))
    (foreach jb (mapcar 'fix arrb)
      (foreach x (list (car xs) (last xs))
        (p3d-diag-x (list x (nth jb ys) z0) (list x (nth jb ys) (- z1 (/ dv 2.0)))
                    (list x (nth (1+ jb) ys) z0) (list x (nth (1+ jb) ys) (- z1 (/ dv 2.0))) "ARR-PARED" '(1.0 0.0 0.0))))
    (setq arrb (p3d-crujias-arr (1- (length xs))))
    (foreach kb (mapcar 'fix arrb)
      (foreach y (list (car ys) (last ys))
        (p3d-diag-x (list (nth kb xs) y z0) (list (nth kb xs) y (- z1 (/ dv 2.0)))
                    (list (nth (1+ kb) xs) y z0) (list (nth (1+ kb) xs) y (- z1 (/ dv 2.0))) "ARR-PARED" '(0.0 1.0 0.0))))
    (setq lv (1+ lv)))
  (p3d-numerar (reverse *p3d-tmp*)))

;; Asigna identificadores P001, V001, ... por tipo
(defun p3d-numerar (lst / cnt r pf c)
  (setq cnt nil r nil)
  (foreach b lst
    (setq pf (cdr (assoc (cadr b) *p3d-pref*)) c (1+ (cond ((cdr (assoc pf cnt))) (0))))
    (setq cnt (if (assoc pf cnt) (subst (cons pf c) (assoc pf cnt) cnt) (cons (cons pf c) cnt)))
    (setq r (cons (cons (strcat pf (p3d-pad c 3)) (cdr b)) r)))
  (reverse r))

(defun p3d-geometria () (if (p3d-nave-p) (p3d-geo-nave) (p3d-geo-edif)))

;; Bases de pilares y hastiales (puntos con z = 0)
(defun p3d-bases (mem / r)
  (setq r nil)
  (foreach b mem
    (if (and (member (cadr b) '("PILAR" "HASTIAL")) (< (abs (caddr (nth 3 b))) 1e-6))
      (setq r (cons (list (nth 3 b) (caddr b)) r))))
  (reverse r))

;; Nudos unicos (clave texto redondeada al mm)
(defun p3d-nudos (mem / tab key)
  (setq tab nil)
  (foreach b mem
    (foreach p (list (nth 3 b) (nth 4 b))
      (setq key (strcat (rtos (car p) 2 3) "," (rtos (cadr p) 2 3) "," (rtos (caddr p) 2 3)))
      (if (not (member key tab)) (setq tab (cons key tab)))))
  (length tab))

;; Conteos por tipo: ((tipo n longitud peso_kg) ...)
(defun p3d-metrado (mem / r L kg it rec)
  (setq r nil)
  (foreach b mem
    (setq L (p3d-dist (nth 3 b) (nth 4 b)) rec (p3d-perfil (caddr b))
          kg (if rec (* L (p3d-pp rec "masa")) 0.0) it (assoc (cadr b) r))
    (if it
      (setq r (subst (list (cadr b) (1+ (cadr it)) (+ L (caddr it)) (+ kg (cadddr it))) it r))
      (setq r (cons (list (cadr b) 1 L kg) r))))
  (reverse r))

;;; ============================================================================
;;;  4. ANALISIS MATRICIAL DEL PORTICO TIPO (plano X-Z, 3 GDL por nudo)
;;; ============================================================================
(defun p3d-zeros (n / r) (setq r nil) (repeat n (setq r (cons 0.0 r))) r)
(defun p3d-mzeros (n / r) (setq r nil) (repeat n (setq r (cons (p3d-zeros n) r))) r)
(defun p3d-vset (v i x / r k)
  (setq r nil k 0) (foreach e v (setq r (cons (if (= k i) x e) r) k (1+ k))) (reverse r))
(defun p3d-vadd (v i x) (p3d-vset v i (+ (nth i v) x)))
(defun p3d-madd (M i j x / row) (setq row (nth i M)) (p3d-vset M i (p3d-vadd row j x)))
(defun p3d-tr (M) (apply 'mapcar (cons 'list M)))
(defun p3d-mxv (M v) (mapcar '(lambda (r) (apply '+ (mapcar '* r v))) M))
(defun p3d-mxm (A B / Bt) (setq Bt (p3d-tr B)) (mapcar '(lambda (r) (mapcar '(lambda (c) (apply '+ (mapcar '* r c))) Bt)) A))

;; Eliminacion de Gauss con pivoteo parcial: resuelve A x = b
(defun p3d-gauss (A b / n M k p i best f rowk rowi x s j)
  (setq n (length b) M (mapcar '(lambda (r v) (append r (list v))) A b) k 0)
  (while (< k n)
    (setq p k best (abs (nth k (nth k M))) i (1+ k))
    (while (< i n) (if (> (abs (nth k (nth i M))) best) (setq p i best (abs (nth k (nth i M))))) (setq i (1+ i)))
    (if (< best 1e-12) (setq k n M nil)
      (progn
        (if (/= p k) (setq rowk (nth k M) M (p3d-vset (p3d-vset M k (nth p M)) p rowk)))
        (setq rowk (nth k M) i (1+ k))
        (while (< i n)
          (setq rowi (nth i M) f (/ (nth k rowi) (nth k rowk)))
          (if (/= f 0.0) (setq M (p3d-vset M i (mapcar '(lambda (a c) (- a (* f c))) rowi rowk))))
          (setq i (1+ i)))
        (setq k (1+ k)))))
  (if (null M) nil
    (progn
      (setq x (p3d-zeros n) i (1- n))
      (while (>= i 0)
        (setq s (nth n (nth i M)) j (1+ i))
        (while (< j n) (setq s (- s (* (nth j (nth i M)) (nth j x))) j (1+ j)))
        (setq x (p3d-vset x i (/ s (nth i (nth i M)))) i (1- i)))
      x)))

(defun p3d-kloc (EA EI L / a b c d)
  (setq a (/ EA L) b (/ (* 12.0 EI) (expt L 3)) c (/ (* 6.0 EI) (* L L)) d (/ (* 4.0 EI) L))
  (list (list a 0.0 0.0 (- a) 0.0 0.0)
        (list 0.0 b c 0.0 (- b) c)
        (list 0.0 c d 0.0 (- c) (/ d 2.0))
        (list (- a) 0.0 0.0 a 0.0 0.0)
        (list 0.0 (- b) (- c) 0.0 b (- c))
        (list 0.0 c (/ d 2.0) 0.0 (- c) d)))
(defun p3d-T6 (c s)
  (list (list c s 0.0 0.0 0.0 0.0) (list (- s) c 0.0 0.0 0.0 0.0) (list 0.0 0.0 1.0 0.0 0.0 0.0)
        (list 0.0 0.0 0.0 c s 0.0) (list 0.0 0.0 0.0 (- s) c 0.0) (list 0.0 0.0 0.0 0.0 0.0 1.0)))
;; fuerzas de empotramiento perfecto para carga uniforme local (qa axial, qp normal)
(defun p3d-fef (qa qp L)
  (list (* -0.5 qa L) (* -0.5 qp L) (/ (* -1.0 qp L L) 12.0)
        (* -0.5 qa L) (* -0.5 qp L) (/ (* qp L L) 12.0)))

;; Cargas por caso en cada barra del portico: (qx qz) globales kN/m
(defun p3d-cargas-portico (fr trib / nod mem W h cm cv q wv wc wpc r m tp p1 p2 x qx qz)
  (setq nod (car fr) mem (cadr fr) W (p3d-sum (p3d-luces (p3d-s "luces"))) h (p3d-n "h")
        cm (p3d-n "cm") cv (p3d-n "cv") q (p3d-n "viento")
        wv (/ (* (p3d-pp (p3d-rec-rol "viga") "masa") *p3d-g*) 1000.0)
        wpc (/ (* (p3d-pp (p3d-rec-rol "pilar") "masa") *p3d-g*) 1000.0)
        wc (/ (/ (* (p3d-pp (p3d-rec-rol "correa") "masa") *p3d-g*) 1000.0) (p3d-n "sepc"))
        r nil)
  (foreach m mem
    (setq tp (car m) p1 (nth (cadr m) nod) p2 (nth (caddr m) nod) x (car p1))
    (setq r (cons
      (if (= tp "PILAR")
        (list (list 0.0 (- wpc))                                  ; D
              (list 0.0 0.0)                                      ; L
              (list (cond ((< x 1e-6) (* 0.8 q trib)) ((> x (- W 1e-6)) (* 0.5 q trib)) (T 0.0)) 0.0) ; W
              (list 0.0 0.0))                                     ; E (nodal)
        (list (list 0.0 (- (+ (* (+ cm wc) trib) wv)))
              (list 0.0 (- (* cv trib)))
              (list 0.0 (* 0.7 q trib))                           ; succion en cubierta
              (list 0.0 0.0)))
      r)))
  (reverse r))

;; Analiza un portico tipo. Devuelve lista por barra:
;;   (L c s fe-por-caso q-por-caso)  y desplazamientos por caso.
(defun p3d-analizar-portico (fr trib / nod mem nn ndof K F casos freel E rec EA EI m p1 p2 L c s
                                 kl Tm kg dofs ql qa qp fe feq res i j u uf caso cargas info
                                 PD PL Zs Us Cs Ss R V ncol tops vb kf info2 t1)
  (setq nod (car fr) mem (cadr fr) nn (length nod) ndof (* 3 nn) E *p3d-E*
        cargas (p3d-cargas-portico fr trib) info nil)
  ;; matriz de rigidez global
  (setq K (p3d-mzeros ndof))
  (foreach m mem
    (setq rec (if (= (car m) "PILAR") (p3d-rec-rol "pilar") (p3d-rec-rol "viga"))
          EA (* E (* (p3d-pp rec "A") 1.0e-4)) EI (* E (* (p3d-pp rec "Ix") 1.0e-8))
          p1 (nth (cadr m) nod) p2 (nth (caddr m) nod)
          L (distance (list (car p1) (cadr p1)) (list (car p2) (cadr p2)))
          c (/ (- (car p2) (car p1)) L) s (/ (- (cadr p2) (cadr p1)) L)
          kl (p3d-kloc EA EI L) Tm (p3d-T6 c s) kg (p3d-mxm (p3d-tr Tm) (p3d-mxm kl Tm))
          dofs (list (* 3 (cadr m)) (+ 1 (* 3 (cadr m))) (+ 2 (* 3 (cadr m)))
                     (* 3 (caddr m)) (+ 1 (* 3 (caddr m))) (+ 2 (* 3 (caddr m)))))
    (setq i 0)
    (foreach di dofs (setq j 0) (foreach dj dofs (setq K (p3d-madd K di dj (nth j (nth i kg))) j (1+ j))) (setq i (1+ i)))
    (setq info (cons (list L c s kl Tm dofs) info)))
  (setq info (reverse info))
  ;; grados de libertad libres
  (setq freel nil i 0)
  (foreach nd nod
    (setq kf (caddr nd))
    (if (= kf 0) (setq freel (append freel (list (* 3 i) (+ 1 (* 3 i)) (+ 2 (* 3 i)))))
      (if (= kf 1) (setq freel (append freel (list (+ 2 (* 3 i)))))))
    (setq i (1+ i)))
  ;; peso sismico (D + 0.25 L) y cortante basal E.030 (metodo estatico)
  (setq PD 0.0 PL 0.0 i 0)
  (foreach ci cargas
    (setq L (car (nth i info)) PD (+ PD (* L (abs (cadr (car ci))))) PL (+ PL (* L (abs (cadr (cadr ci))))) i (1+ i)))
  (setq Zs (cadr (p3d-nth-safe (p3d-i "zona") *p3d-zonas* (caddr *p3d-zonas*)))
        Ss (nth (p3d-i "suelo") (caddr (p3d-nth-safe (p3d-i "zona") *p3d-zonas* (caddr *p3d-zonas*))))
        Us (cadr (p3d-nth-safe (p3d-i "uso") *p3d-usos* (last *p3d-usos*))) Cs 2.5
        R (cadr (p3d-nth-safe (p3d-i "sist") *p3d-sist* (car *p3d-sist*)))
        V (* (/ (* Zs Us Cs Ss) R) (+ PD (* 0.25 PL))))
  (setq tops nil i 0)
  (foreach m mem (if (= (car m) "PILAR") (setq tops (cons (caddr m) tops))))
  (setq ncol (length tops))
  ;; resolver los cuatro casos simples D, L, W, E
  (setq res nil caso 0)
  (repeat 4
    (setq F (p3d-zeros ndof) i 0)
    (foreach m mem
      (setq ql (nth caso (nth i cargas)) c (cadr (nth i info)) s (caddr (nth i info)) L (car (nth i info))
            qa (+ (* (car ql) c) (* (cadr ql) s)) qp (+ (* -1.0 (car ql) s) (* (cadr ql) c))
            fe (p3d-fef qa qp L) feq (p3d-mxv (p3d-tr (nth 4 (nth i info))) fe) j 0)
      (foreach d (nth 5 (nth i info)) (setq F (p3d-vadd F d (- (nth j feq))) j (1+ j)))
      (setq i (1+ i)))
    (if (= caso 3) (foreach t1 tops (setq F (p3d-vadd F (* 3 t1) (/ V ncol)))))
    (setq u (p3d-gauss (mapcar '(lambda (r) (mapcar '(lambda (d) (nth d r)) freel))
                               (mapcar '(lambda (d) (nth d K)) freel))
                       (mapcar '(lambda (d) (nth d F)) freel)))
    (setq uf (p3d-zeros ndof) j 0)
    (if u (foreach d freel (setq uf (p3d-vset uf d (nth j u)) j (1+ j))))
    (setq res (cons uf res) caso (1+ caso)))
  (setq res (reverse res))
  ;; fuerzas de extremo por barra y caso
  (setq i 0 vb nil)
  (foreach m mem
    (setq info2 (nth i info) L (car info2) c (cadr info2) s (caddr info2) kl (nth 3 info2) Tm (nth 4 info2))
    (setq fe nil caso 0 qa nil)
    (repeat 4
      (setq ql (nth caso (nth i cargas))
            qp (list (+ (* (car ql) c) (* (cadr ql) s)) (+ (* -1.0 (car ql) s) (* (cadr ql) c)))
            u (mapcar '(lambda (d) (nth d (nth caso res))) (nth 5 info2)))
      (setq fe (cons (mapcar '+ (p3d-mxv kl (p3d-mxv Tm u)) (p3d-fef (car qp) (cadr qp) L)) fe)
            qa (cons qp qa) caso (1+ caso)))
    (setq vb (cons (list (car m) L (reverse fe) (reverse qa)) vb) i (1+ i)))
  (list (reverse vb) res V))

;;; ============================================================================
;;;  5. VERIFICACION AISC 360-22 (LRFD)
;;; ============================================================================
(defun p3d-pc (rec KLx KLy / Fy A rx ry sl Fe Fcr)   ; phi*Pn (kN) y esbeltez
  (setq Fy (p3d-fy) A (* (p3d-pp rec "A") 1e-4) rx (* (p3d-pp rec "rx") 0.01) ry (* (p3d-pp rec "ry") 0.01)
        sl (max (/ KLx rx) (/ KLy ry) 1.0) Fe (/ (* pi pi *p3d-E*) (* sl sl))
        Fcr (if (<= sl (* 4.71 (sqrt (/ *p3d-E* Fy)))) (* (expt 0.658 (/ Fy Fe)) Fy) (* 0.877 Fe)))
  (list (* 0.9 Fcr A) sl))
(defun p3d-mc (rec Lb / Fy Z Sx Mp ry d bf tw tf rts Lp Lr Mn Fcr)   ; phi*Mn (kN.m)
  (setq Fy (p3d-fy) Z (* (p3d-pp rec "Zx") 1e-6) Sx (* (p3d-pp rec "Sx") 1e-6) Mp (* Fy Z)
        ry (* (p3d-pp rec "ry") 0.01) d (p3d-pp rec "d") bf (p3d-pp rec "bf") tw (p3d-pp rec "tw") tf (p3d-pp rec "tf"))
  (if (or (<= Z 0.0) (<= tf 0.0)) 1e-6
    (progn
      (setq rts (* 0.001 (/ bf (sqrt (* 12.0 (+ 1.0 (/ (* d tw) (* 6.0 bf tf)))))))
            Lp (* 1.76 ry (sqrt (/ *p3d-E* Fy))) Lr (* pi rts (sqrt (/ *p3d-E* (* 0.7 Fy)))))
      (cond ((<= Lb Lp) (setq Mn Mp))
            ((<= Lb Lr) (setq Mn (- Mp (* (- Mp (* 0.7 Fy Sx)) (/ (- Lb Lp) (- Lr Lp))))))
            (T (setq Fcr (/ (* pi pi *p3d-E*) (expt (/ Lb rts) 2)) Mn (min Mp (* Fcr Sx)))))
      (* 0.9 Mn))))
(defun p3d-vc (rec) (* 0.6 (p3d-fy) (* 1e-6 (p3d-pp rec "d") (max (p3d-pp rec "tw") 1e-3))))
(defun p3d-pt (rec) (* 0.9 (p3d-fy) (* (p3d-pp rec "A") 1e-4)))
(defun p3d-pt-barra (rec) (* 0.75 0.75 (p3d-fu) (* (p3d-pp rec "A") 1e-4)))
(defun p3d-h1 (Pr Pc Mr Mc / a)
  (setq a (if (> Pc 0.0) (/ Pr Pc) 0.0))
  (if (>= a 0.2) (+ a (* (/ 8.0 9.0) (/ Mr Mc))) (+ (/ a 2.0) (/ Mr Mc))))
(defun p3d-estado (r) (cond ((<= r 0.90) "Conforme") ((<= r 1.00) "Conforme con observacion") (T "No conforme")))
(defun p3d-color (r) (cond ((<= r 0.90) 3) ((<= r 1.00) 2) (T 1)))

;; Envolvente de una barra del portico: (ratio combo Nc M V)
(defun p3d-env-barra (vb rec KLx KLy Lb / best bc L fes qs f q N1 V1 M1 qa qp Mx x Nc Vm Pc Mc Vc r k)
  (setq L (cadr vb) fes (caddr vb) qs (cadddr vb) best -1.0 bc "" Pc (car (p3d-pc rec KLx KLy))
        Mc (p3d-mc rec Lb) Vc (p3d-vc rec))
  (foreach cb *p3d-combos*
    (setq f (p3d-comb6 fes (cdr cb)) q (p3d-comb2 qs (cdr cb))
          N1 (nth 0 f) V1 (nth 1 f) M1 (nth 2 f) qa (car q) qp (cadr q) Mx 0.0 k 0)
    (repeat 11
      (setq x (* L (/ k 10.0)) Mx (max Mx (abs (+ (- M1) (* V1 x) (* 0.5 qp x x)))) k (1+ k)))
    (setq Nc (max N1 (+ N1 (* qa L)) 0.0)
          Vm (max (abs V1) (abs (+ V1 (* qp L))))
          r (max (p3d-h1 Nc Pc Mx Mc) (/ Vm Vc)))
    (if (> r best) (setq best r bc (car cb))))
  (list best bc))
(defun p3d-comb6 (fes fac / r k) (setq r (p3d-zeros 6) k 0)
  (foreach f fes (setq r (mapcar '(lambda (a b) (+ a (* (nth k fac) b))) r f) k (1+ k))) r)
(defun p3d-comb2 (qs fac / r k) (setq r '(0.0 0.0) k 0)
  (foreach q qs (setq r (mapcar '(lambda (a b) (+ a (* (nth k fac) b))) r q) k (1+ k))) r)

;; Verificacion completa. Devuelve alist id -> (ratio combo) y lista de resultados globales
(defun p3d-verificar (mem / out nave fr luces W h i s n trib an resI resE lb Kf pil vig serv ratio
                          Lr rec q sepc ntens Lt cm cv wD wL wu Mu ca sa gable Froof nbb V Nd Ld
                          Pc r amr hs Lp P ss dz ux Rs lim drift ref pv)
  (setq out nil nave (p3d-nave-p) lb (p3d-n "lb") Kf (p3d-n "k") q (p3d-n "viento")
        luces (p3d-luces (p3d-s "luces")) W (p3d-sum luces) h (p3d-n "h") i (/ (p3d-n "pend") 100.0)
        cm (p3d-n "cm") cv (p3d-n "cv") sepc (p3d-n "sepc") ntens (p3d-i "ntens")
        Rs (cadr (p3d-nth-safe (p3d-i "sist") *p3d-sist* (car *p3d-sist*)))
        lim (cadr (p3d-nth-safe (p3d-i "flecha") *p3d-flecha* (cadr *p3d-flecha*))) serv nil)
  (if nave
    (progn
      (setq s (p3d-n "sep") n (p3d-i "npor") fr (p3d-frame2d)
            resI (p3d-analizar-portico fr s) resE (p3d-analizar-portico fr (/ s 2.0))
            ca (/ 1.0 (sqrt (+ 1.0 (* i i)))) sa (* i ca))
      ;; servicio: flecha en cumbrera (D+L) y deriva por sismo (portico interior)
      (setq pv (vl-position (/ W 2.0) (mapcar 'car (car fr))))
      (setq dz (abs (+ (nth (+ 1 (* 3 (p3d-idx-cumbrera fr))) (car (cadr resI)))
                       (nth (+ 1 (* 3 (p3d-idx-cumbrera fr))) (cadr (cadr resI))))))
      (setq ux (p3d-max (mapcar '(lambda (m) (abs (nth (* 3 (caddr m)) (nth 3 (cadr resI)))))
                                (vl-remove-if-not '(lambda (m) (= (car m) "PILAR")) (cadr fr)))))
      (setq drift (/ (* 0.75 Rs ux) h))
      (setq serv (list (list "Flecha vertical en cumbrera (D+L)" (* 1000.0 dz) (* 1000.0 (/ (p3d-max luces) lim)) "mm")
                       (list "Deriva lateral inelastica (E.030)" drift 0.010 "-")
                       (list "Cortante basal del portico interior" (caddr resI) 0.0 "kN")))
      (setq *p3d-env* (list (cons "I" (p3d-env-portico (car resI) fr lb Kf))
                            (cons "E" (p3d-env-portico (car resE) fr lb Kf))))
      ;; acciones de viento en fachada (hastial) para el sistema longitudinal
      (setq gable (+ (* W h) (/ (* W W i) 4.0)) Froof (/ (* 0.8 q gable) 2.0)
            nbb (max 1 (length (p3d-crujias-arr (1- n))))))
    (setq s 0.0))
  (foreach b mem
    (setq rec (p3d-perfil (caddr b)) Lt (p3d-dist (nth 3 b) (nth 4 b)) ref (nth 6 b) ratio nil)
    (cond
      ;; barras de portico analizadas
      ((and nave ref)
       (setq ratio (nth (cdr ref) (cdr (assoc (car ref) *p3d-env*)))))
      ;; correas y viguetas: flexion simple
      ((member (cadr b) '("CORREA" "VIGUETA"))
       (setq ss (if nave sepc (p3d-n "sepc")) wD (+ (* cm ss) (/ (* (p3d-pp rec "masa") *p3d-g*) 1000.0)) wL (* cv ss)
             wu (max (* 1.4 wD) (+ (* 1.2 wD) (* 1.6 wL)))
             Mu (/ (* wu (if nave ca 1.0) Lt Lt) 8.0)
             ;; gravedad: ala superior comprimida arriostrada por la cobertura (phi*Fy*Sx)
             r (/ Mu (* 0.9 (p3d-fy) (* (p3d-pp rec "Sx") 1e-6))))
       (setq ratio (list r "1.2D+1.6L"))
       ;; succion de viento: ala inferior comprimida, Lb = distancia entre tensores
       (if nave
         (progn
           (setq Mu (/ (* (abs (- (* 0.9 wD) (* 0.7 q ss))) Lt Lt) 8.0)
                 r (/ Mu (if (and (= (p3d-pp rec "tipo") "C") (<= (p3d-pp rec "tf") 4.0))
                           ;; perfil conformado en frio: metodo del factor R (AISI S100, I6.2.1)
                           (* 0.9 (if (<= (p3d-pp rec "d") 165.0) 0.40 0.50) (p3d-fy) (* (p3d-pp rec "Sx") 1e-6))
                           (p3d-mc rec (/ Lt (1+ ntens))))))
           (if (> r (car ratio)) (setq ratio (list r "0.9D+1.0W"))))))
      ;; tensores: traccion por componente tangencial de las correas
      ((= (cadr b) "TENSOR")
       (setq wu (+ (* 1.2 (+ cm 0.07)) (* 1.6 cv)) P (* wu sa (/ s (1+ ntens)) (/ Lt ca))
             ratio (list (/ P (p3d-pt-barra rec)) "1.2D+1.6L")))
      ;; arriostres: traccion (cruz) o compresion (diagonal simple) + esbeltez
      ((member (cadr b) '("ARR-TECHO" "ARR-PARED"))
       (if nave
         (setq V (/ Froof 2.0 nbb) Nd (* V (/ Lt s)))
         (setq V (* 0.10 (p3d-n "cm") (p3d-sum luces) (p3d-sum (p3d-luces (p3d-s "vanosy"))))
               Nd (/ (* V Lt) (max 3.0 (abs (- (cadr (nth 4 b)) (cadr (nth 3 b))))))))
       (setq r (if (= (p3d-s "arrtipo") "0") (/ Nd (if (= (p3d-pp rec "tipo") "R") (p3d-pt-barra rec) (p3d-pt rec)))
                                              (/ Nd (car (p3d-pc rec Lt Lt)))))
       (if (/= (p3d-pp rec "tipo") "R")
         (setq r (max r (/ (/ Lt (* 0.01 (p3d-pp rec "ry"))) 300.0))))
       (setq ratio (list r "1.2D+1.0W+0.5L")))
      ;; amarres, cumbrera y vigas secundarias: puntal + flexion por peso propio
      ((member (cadr b) '("AMARRE" "CUMBRERA" "VIGA-SEC"))
       (setq P (if nave (if (= (cadr b) "CUMBRERA") (/ Froof 4.0) (/ Froof 2.0)) 5.0)
             Pc (car (p3d-pc rec Lt Lt))
             Mu (/ (* 1.2 (/ (* (p3d-pp rec "masa") *p3d-g*) 1000.0) Lt Lt) 8.0))
       (if (not nave) (setq Mu (+ Mu (/ (* (+ (* 1.2 cm) (* 1.6 cv)) (/ (p3d-n "sepc") 2.0) Lt Lt) 10.0))))
       (setq ratio (list (p3d-h1 P Pc Mu (p3d-mc rec (if nave Lt (p3d-n "sepc")))) "1.2D+1.0W+0.5L")))
      ;; columnas de hastial: viento normal a la fachada
      ((= (cadr b) "HASTIAL")
       (setq hs (p3d-n "sh") Mu (/ (* q hs Lt Lt) 8.0) P (* 1.2 cm hs (/ s 2.0))
             ratio (list (p3d-h1 P (car (p3d-pc rec Lt lb)) Mu (p3d-mc rec lb)) "0.9D+1.0W")))
      ;; edificio: vigas y pilares por areas tributarias
      ((and (not nave) (= (cadr b) "VIGA"))
       (setq ss (p3d-trib-y b) wu (+ (* 1.2 (+ (* cm ss) (/ (* (p3d-pp rec "masa") *p3d-g*) 1000.0))) (* 1.6 cv ss))
             Mu (/ (* wu Lt Lt) 10.0)
             ratio (list (max (/ Mu (p3d-mc rec (p3d-n "sepc"))) (/ (* 0.5 wu Lt) (p3d-vc rec))) "1.2D+1.6L")))
      ((and (not nave) (= (cadr b) "PILAR"))
       (setq P (p3d-axial-edif b) Mu (* 0.05 P)
             ratio (list (p3d-h1 P (car (p3d-pc rec (* Kf Lt) (min lb Lt))) Mu (p3d-mc rec (min lb Lt))) "1.2D+1.6L"))))
    (if (null ratio) (setq ratio (list 0.0 "-")))
    (setq out (cons (cons (car b) ratio) out)))
  (setq *p3d-serv* serv)
  (reverse out))

(defun p3d-idx-cumbrera (fr / W k r)
  (setq W (p3d-sum (p3d-luces (p3d-s "luces"))) k 0 r 0)
  (foreach nd (car fr) (if (and (equal (car nd) (/ W 2.0) 1e-6) (> (cadr nd) 0.0)) (setq r k)) (setq k (1+ k)))
  r)
;; envolvente de todas las barras de un portico tipo
(defun p3d-env-portico (vbs fr lb Kf / r k m rec L luces i)
  (setq r nil k 0 luces (p3d-luces (p3d-s "luces")) i (/ (p3d-n "pend") 100.0))
  (foreach vb vbs
    (setq m (nth k (cadr fr)) L (cadr vb))
    (if (= (car m) "PILAR")
      (setq rec (p3d-rec-rol "pilar") r (cons (p3d-env-barra vb rec (* Kf L) (min lb L) (min lb L)) r))
      (setq rec (p3d-rec-rol "viga")
            r (cons (p3d-env-barra vb rec (* (/ (p3d-sum luces) 2.0) (sqrt (+ 1.0 (* i i)))) lb lb) r)))
    (setq k (1+ k)))
  (reverse r))
;; ancho tributario de una viga principal del edificio (vanos en Y)
(defun p3d-trib-y (b / ys y k r)
  (setq ys (p3d-acum (p3d-luces (p3d-s "vanosy"))) y (cadr (nth 3 b)) r 0.0 k 0)
  (foreach yy ys
    (if (equal yy y 1e-6)
      (setq r (+ (if (> k 0) (/ (- yy (nth (1- k) ys)) 2.0) 0.0)
                 (if (< k (1- (length ys))) (/ (- (nth (1+ k) ys) yy) 2.0) 0.0))))
    (setq k (1+ k)))
  r)
;; axial de un pilar del edificio por area tributaria y niveles superiores
(defun p3d-axial-edif (b / xs ys x y tx ty k npis lvl z0 wu)
  (setq xs (p3d-acum (p3d-luces (p3d-s "luces"))) ys (p3d-acum (p3d-luces (p3d-s "vanosy")))
        x (car (nth 3 b)) y (cadr (nth 3 b)) z0 (caddr (nth 3 b)) npis (p3d-i "npis"))
  (setq tx (p3d-trib-1d xs x) ty (p3d-trib-1d ys y)
        lvl (- npis (if (< z0 1e-6) 0 (1+ (fix (+ (/ (- z0 (p3d-n "h")) (p3d-n "hpis")) 1e-6)))))
        wu (+ (* 1.2 (+ (p3d-n "cm") 0.5)) (* 1.6 (p3d-n "cv"))))
  (* wu tx ty (max lvl 1)))
(defun p3d-trib-1d (ps v / k r)
  (setq k 0 r 0.0)
  (foreach p ps
    (if (equal p v 1e-6)
      (setq r (+ (if (> k 0) (/ (- p (nth (1- k) ps)) 2.0) 0.0)
                 (if (< k (1- (length ps))) (/ (- (nth (1+ k) ps) p) 2.0) 0.0))))
    (setq k (1+ k)))
  r)

;; Maximo por rol: ((rol ratio id) ...)
(defun p3d-max-rol (mem rat / r rol it x)
  (setq r nil)
  (foreach b mem
    (setq rol (cdr (assoc (cadr b) *p3d-rol*)) x (cadr (assoc (car b) rat)) it (assoc rol r))
    (if (or (null it) (> x (cadr it)))
      (setq r (if it (subst (list rol x (car b)) it r) (cons (list rol x (car b)) r)))))
  r)

;; Autodimensionado: sube al perfil siguiente de la serie mientras algun rol falle
(defun p3d-dimensionar ( / it mem rat mx cambios fin sig hist)
  (setq it 0 fin nil hist nil)
  (while (not fin)
    (setq mem (p3d-geometria) rat (p3d-verificar mem) mx (p3d-max-rol mem rat) cambios nil)
    (if (p3d-on "auto")
      (foreach x mx
        (if (and (> (cadr x) 1.0) (setq sig (p3d-sig (p3d-s (car x)))))
          (progn (setq hist (cons (strcat (car x) ": " (p3d-s (car x)) " -> " sig) hist)
                       cambios T)
                 (p3d-set (car x) sig)))))
    ;; estados limite de servicio: deriva -> pilar ; flecha -> viga
    (if (and (p3d-on "auto") *p3d-serv*)
      (foreach pr (list (list (cadr *p3d-serv*) "pilar") (list (car *p3d-serv*) "viga"))
        (if (and (> (cadr (car pr)) (caddr (car pr))) (setq sig (p3d-sig (p3d-s (cadr pr)))))
          (progn (setq hist (cons (strcat (cadr pr) ": " (p3d-s (cadr pr)) " -> " sig " (servicio)") hist)
                       cambios T)
                 (p3d-set (cadr pr) sig)))))
    (setq it (1+ it))
    (if (or (not cambios) (>= it 8)) (setq fin T)))
  (list mem rat (reverse hist) mx))

;;; ============================================================================
;;;  6. SALIDA EN AUTOCAD: CAPAS, SOLIDOS, DETALLES Y ANOTACIONES
;;; ============================================================================
(defun p3d-ms () (vla-get-ModelSpace (vla-get-ActiveDocument (vlax-get-acad-object))))
(defun p3d-ax-p () (and (vlax-get-acad-object) (not *p3d-sin-solidos*)))

(defun p3d-capa (nom col / )
  (if (not (tblsearch "LAYER" nom))
    (entmake (list '(0 . "LAYER") '(100 . "AcDbSymbolTableRecord") '(100 . "AcDbLayerTableRecord")
                   (cons 2 nom) '(70 . 0) (cons 62 col) '(6 . "Continuous")))))
(defun p3d-crear-capas ()
  (foreach c *p3d-capas* (p3d-capa (cadr c) (caddr c)))
  (foreach c *p3d-capas-aux* (p3d-capa (car c) (cadr c))))
(defun p3d-capa-tipo (tp) (cadr (assoc tp *p3d-capas*)))

(defun p3d-borrar ( / ss i n)
  (setq n 0)
  (if (setq ss (ssget "_X" '((8 . "P3D-*"))))
    (progn (setq i 0) (repeat (sslength ss) (entdel (ssname ss i)) (setq i (1+ i))) (setq n (sslength ss))))
  (setq *p3d-reg* nil)
  n)

(defun p3d-xdata (en lst)
  (if (not (tblsearch "APPID" *p3d-app*)) (regapp *p3d-app*))
  (entmod (append (entget en) (list (list -3 (cons *p3d-app* lst))))))

;; Contorno de la seccion (mm, centrado en el baricentro aproximado)
(defun p3d-contorno (rec / tp d b tw tf e)
  (setq tp (p3d-pp rec "tipo") d (p3d-pp rec "d") b (p3d-pp rec "bf") tw (p3d-pp rec "tw") tf (p3d-pp rec "tf"))
  (cond
    ((= tp "I")
     (list (list (/ b -2.0) (/ d -2.0)) (list (/ b 2.0) (/ d -2.0)) (list (/ b 2.0) (+ (/ d -2.0) tf))
           (list (/ tw 2.0) (+ (/ d -2.0) tf)) (list (/ tw 2.0) (- (/ d 2.0) tf)) (list (/ b 2.0) (- (/ d 2.0) tf))
           (list (/ b 2.0) (/ d 2.0)) (list (/ b -2.0) (/ d 2.0)) (list (/ b -2.0) (- (/ d 2.0) tf))
           (list (/ tw -2.0) (- (/ d 2.0) tf)) (list (/ tw -2.0) (+ (/ d -2.0) tf)) (list (/ b -2.0) (+ (/ d -2.0) tf))))
    ((= tp "C")
     (setq e (* 0.3 b))
     (mapcar '(lambda (p) (list (- (car p) e) (cadr p)))
       (list (list 0.0 (/ d -2.0)) (list b (/ d -2.0)) (list b (+ (/ d -2.0) tf)) (list tw (+ (/ d -2.0) tf))
             (list tw (- (/ d 2.0) tf)) (list b (- (/ d 2.0) tf)) (list b (/ d 2.0)) (list 0.0 (/ d 2.0)))))
    ((= tp "L")
     (setq e (/ (+ (* b b) (* b tw) (- (* tw tw))) (* 2.0 (- (* 2.0 b) tw))))
     (mapcar '(lambda (p) (list (- (car p) e) (- (cadr p) e)))
       (list '(0.0 0.0) (list b 0.0) (list b tw) (list tw tw) (list tw d) (list 0.0 d))))
    (T nil)))

;; Region de la seccion en el origen (cache por perfil)
(defun p3d-region (nom / rec pts sf arr pl reg ms)
  (if (assoc nom *p3d-reg*) (cdr (assoc nom *p3d-reg*))
    (progn
      (setq rec (p3d-perfil nom) ms (p3d-ms) sf (/ (p3d-uf) 1000.0))
      (if (= (p3d-pp rec "tipo") "R")
        (setq pl (vla-AddCircle ms (vlax-3d-point 0.0 0.0 0.0) (* sf 0.5 (p3d-pp rec "d"))))
        (progn
          (setq pts (apply 'append (mapcar '(lambda (p) (list (* sf (car p)) (* sf (cadr p)))) (p3d-contorno rec)))
                arr (vlax-make-safearray vlax-vbDouble (cons 0 (1- (length pts)))))
          (vlax-safearray-fill arr pts)
          (setq pl (vla-AddLightWeightPolyline ms (vlax-make-variant arr)))
          (vla-put-Closed pl :vlax-true)))
      (setq reg (car (vlax-invoke ms 'AddRegion (list pl))))
      (vla-Delete pl)
      (setq *p3d-reg* (cons (cons nom reg) *p3d-reg*))
      reg)))
(defun p3d-limpiar-regiones ()
  (foreach r *p3d-reg* (vl-catch-all-apply 'vla-Delete (list (cdr r))))
  (setq *p3d-reg* nil))

;; Solido de una barra: extrusion de la region + transformacion 4x4
(defun p3d-solido (b capa col / reg sol L uf tri en)
  (setq uf (p3d-uf) L (p3d-dist (nth 3 b) (nth 4 b)))
  (if (p3d-ax-p)
    (progn
      (setq reg (p3d-region (caddr b))
            sol (vla-AddExtrudedSolid (p3d-ms) reg (* uf L) 0.0)
            tri (p3d-triedro (nth 3 b) (nth 4 b) (nth 5 b)))
      (vla-TransformBy sol (vlax-tmatrix (p3d-matriz (nth 3 b) tri uf)))
      (vla-put-Layer sol capa)
      (if col (vla-put-Color sol col))
      (setq en (vlax-vla-object->ename sol)))
    (setq en (p3d-linea (nth 3 b) (nth 4 b) capa col)))
  en)

(defun p3d-linea (p1 p2 capa col / uf l)
  (setq uf (p3d-uf))
  (setq l (list '(0 . "LINE") (cons 8 capa) (cons 10 (p3d-vx p1 uf)) (cons 11 (p3d-vx p2 uf))))
  (if col (setq l (append l (list (cons 62 col)))))
  (entmake l)
  (entlast))

(defun p3d-caja (c dx dy dz capa / uf o)   ; caja centrada en planta, c = esquina inferior centrada
  (setq uf (p3d-uf))
  (if (p3d-ax-p)
    (progn (setq o (vla-AddBox (p3d-ms) (vlax-3d-point (* uf (car c)) (* uf (cadr c)) (* uf (+ (caddr c) (/ dz 2.0))))
                               (* uf dx) (* uf dy) (* uf dz)))
           (vla-put-Layer o capa))))
(defun p3d-cilindro (c r hz capa / uf o)
  (setq uf (p3d-uf))
  (if (p3d-ax-p)
    (progn (setq o (vla-AddCylinder (p3d-ms) (vlax-3d-point (* uf (car c)) (* uf (cadr c)) (* uf (+ (caddr c) (/ hz 2.0))))
                                    (* uf r) (* uf hz)))
           (vla-put-Layer o capa))))

;; Placa base, pernos de anclaje y pedestal en cada base
(defun p3d-detalles-base (bases / rec bp tp db hp ex p d bf)
  (foreach bs bases
    (setq p (car bs) rec (p3d-rec-rol (if (= (cadr bs) "PILAR") "pilar" "hastial"))
          d (/ (p3d-pp rec "d") 1000.0) bf (/ (p3d-pp rec "bf") 1000.0)
          bp (+ (max d bf) 0.15) tp (if (> d 0.25) 0.025 0.019)
          db (/ (cadr (p3d-nth-safe (p3d-i "perno") *p3d-pernos* (cadr *p3d-pernos*))) 1000.0)
          hp (p3d-n "hped") ex (- (/ bp 2.0) 0.05))
    (if (p3d-on "placa")
      (progn
        (p3d-caja p bp bp tp "P3D-PLACAS")
        (foreach sg '((1 1) (1 -1) (-1 1) (-1 -1))
          (p3d-cilindro (list (+ (car p) (* (car sg) ex)) (+ (cadr p) (* (cadr sg) ex)) (- (min hp 0.45)))
                        (/ db 2.0) (+ (min hp 0.45) tp 0.06) "P3D-PERNOS"))))
    (if (p3d-on "ped")
      (p3d-caja (list (car p) (cadr p) (- hp)) (+ bp 0.20) (+ bp 0.20) hp "P3D-PEDESTALES"))))

;; Texto en el plano XY
(defun p3d-texto (p txt alt capa just / uf)
  (setq uf (p3d-uf))
  (entmake (list '(0 . "TEXT") (cons 8 capa) (cons 10 (p3d-vx p uf)) (cons 11 (p3d-vx p uf))
                 (cons 40 (* uf alt)) (cons 1 txt) (cons 72 just) '(73 . 2))))
(defun p3d-circulo (c r capa / uf) (setq uf (p3d-uf))
  (entmake (list '(0 . "CIRCLE") (cons 8 capa) (cons 10 (p3d-vx c uf)) (cons 40 (* uf r)))))
(defun p3d-cota (p1 p2 off / uf o)
  (setq uf (p3d-uf))
  (if (p3d-ax-p)
    (progn
      (setq o (vla-AddDimAligned (p3d-ms) (vlax-3d-point (p3d-vx p1 uf)) (vlax-3d-point (p3d-vx p2 uf))
                                 (vlax-3d-point (p3d-vx off uf))))
      (vla-put-Layer o "P3D-COTAS")
      (vl-catch-all-apply 'vla-put-TextHeight (list o (* uf 0.25)))
      (vl-catch-all-apply 'vla-put-ArrowheadSize (list o (* uf 0.20))))))

;; Ejes de replanteo (letras en X, numeros en Y) y cotas en planta (z = 0)
(defun p3d-ejes-cotas ( / xs ys W Lt k)
  (setq xs (p3d-acum (p3d-luces (p3d-s "luces"))) W (last xs)
        ys (if (p3d-nave-p) (p3d-acum (p3d-luces (strcat (itoa (1- (p3d-i "npor"))) "*" (p3d-s "sep"))))
                            (p3d-acum (p3d-luces (p3d-s "vanosy"))))
        Lt (last ys) k 0)
  (foreach x xs
    (p3d-linea (list x -3.0 0.0) (list x (+ Lt 3.0) 0.0) "P3D-EJES" nil)
    (p3d-circulo (list x -3.6 0.0) 0.6 "P3D-EJES")
    (p3d-texto (list x -3.6 0.0) (chr (+ 65 k)) 0.5 "P3D-EJES" 1)
    (setq k (1+ k)))
  (setq k 1)
  (foreach y ys
    (p3d-linea (list -3.0 y 0.0) (list (+ W 3.0) y 0.0) "P3D-EJES" nil)
    (p3d-circulo (list -3.6 y 0.0) 0.6 "P3D-EJES")
    (p3d-texto (list -3.6 y 0.0) (itoa k) 0.5 "P3D-EJES" 1)
    (setq k (1+ k)))
  (setq k 0)
  (while (< k (1- (length xs)))
    (p3d-cota (list (nth k xs) -1.5 0.0) (list (nth (1+ k) xs) -1.5 0.0) (list (nth k xs) -2.2 0.0)) (setq k (1+ k)))
  (setq k 0)
  (while (< k (1- (length ys)))
    (p3d-cota (list (+ W 1.5) (nth k ys) 0.0) (list (+ W 1.5) (nth (1+ k) ys) 0.0) (list (+ W 2.2) (nth k ys) 0.0)) (setq k (1+ k)))
  (p3d-cota (list 0.0 (+ Lt 4.0) 0.0) (list W (+ Lt 4.0) 0.0) (list 0.0 (+ Lt 4.6) 0.0)))

;; Cuadro de metrado y resumen de verificacion junto al modelo
(defun p3d-cuadro (mem rat mx / W x0 y0 met y tot fila)
  (setq W (p3d-sum (p3d-luces (p3d-s "luces"))) x0 (+ W 8.0) y0 0.0 met (p3d-metrado mem) tot 0.0 y y0)
  (p3d-texto (list x0 (+ y0 1.2) 0.0) (strcat "PORTICO3D - " (p3d-s "nombre") "  |  " (nth (p3d-i "tipo") *p3d-tipos*)) 0.45 "P3D-CUADRO" 0)
  (p3d-texto (list x0 (+ y0 0.5) 0.0) (strcat "Acero " (car (p3d-acero)) "  |  Apoyo " (if (= (p3d-s "apoyo") "E") "empotrado" "articulado")
                                       "  |  " (nth (p3d-i "norma") *p3d-normas*)) 0.30 "P3D-CUADRO" 0)
  (setq y (- y0 0.4))
  (p3d-texto (list x0 y 0.0) "TIPO            PERFIL          CANT.   LONG.(m)   PESO(kg)   U max" 0.30 "P3D-CUADRO" 0)
  (foreach m met
    (setq y (- y 0.55) tot (+ tot (cadddr m))
          fila (strcat (p3d-rpad (car m) 16) (p3d-rpad (p3d-s (cdr (assoc (car m) *p3d-rol*))) 16)
                       (p3d-rpad (itoa (cadr m)) 8) (p3d-rpad (p3d-f (caddr m) 1) 11) (p3d-rpad (p3d-f (cadddr m) 0) 11)
                       (p3d-f (p3d-max (mapcar '(lambda (b) (if (= (cadr b) (car m)) (cadr (assoc (car b) rat)) 0.0)) mem)) 2)))
    (p3d-texto (list x0 y 0.0) fila 0.30 "P3D-CUADRO" 0))
  (setq y (- y 0.7))
  (p3d-texto (list x0 y 0.0) (strcat "PESO TOTAL DE ACERO ESTRUCTURAL: " (p3d-f (/ tot 1000.0) 2) " t   ("
                                     (p3d-f (/ tot (max 1.0 (p3d-area-planta))) 1) " kg/m2)") 0.35 "P3D-CUADRO" 0)
  (p3d-linea (list (- x0 0.3) (+ y0 1.8) 0.0) (list (+ x0 24.0) (+ y0 1.8) 0.0) "P3D-CUADRO" nil)
  (p3d-linea (list (- x0 0.3) (- y 0.5) 0.0) (list (+ x0 24.0) (- y 0.5) 0.0) "P3D-CUADRO" nil)
  tot)
(defun p3d-rpad (s w) (while (< (strlen s) w) (setq s (strcat s " "))) s)
(defun p3d-area-planta ()
  (* (p3d-sum (p3d-luces (p3d-s "luces")))
     (if (p3d-nave-p) (* (1- (p3d-i "npor")) (p3d-n "sep")) (p3d-sum (p3d-luces (p3d-s "vanosy"))))
     (if (p3d-nave-p) 1.0 (p3d-i "npis"))))

;;; ============================================================================
;;;  7. REPORTES (CSV y memoria TXT)
;;; ============================================================================
(defun p3d-dir ( / d) (setq d (getvar "DWGPREFIX")) (if (or (null d) (= d "")) (getvar "TEMPPREFIX") d))
(defun p3d-reporte (mem rat hist mx tot / f fn p1 p2 r)
  (setq fn (strcat (p3d-dir) (vl-string-translate " /\\:" "____" (p3d-s "nombre")) "_P3D.csv"))
  (if (setq f (open fn "w"))
    (progn
      (write-line "ID;TIPO;PERFIL;XI;YI;ZI;XJ;YJ;ZJ;LONGITUD_m;PESO_kg;RELACION;COMBINACION;ESTADO" f)
      (foreach b mem
        (setq p1 (nth 3 b) p2 (nth 4 b) r (cdr (assoc (car b) rat)))
        (write-line (strcat (car b) ";" (cadr b) ";" (caddr b) ";"
                            (p3d-f (car p1) 3) ";" (p3d-f (cadr p1) 3) ";" (p3d-f (caddr p1) 3) ";"
                            (p3d-f (car p2) 3) ";" (p3d-f (cadr p2) 3) ";" (p3d-f (caddr p2) 3) ";"
                            (p3d-f (p3d-dist p1 p2) 3) ";"
                            (p3d-f (* (p3d-dist p1 p2) (p3d-pp (p3d-perfil (caddr b)) "masa")) 1) ";"
                            (p3d-f (car r) 3) ";" (cadr r) ";" (p3d-estado (car r))) f))
      (close f)))
  (setq fn (strcat (p3d-dir) (vl-string-translate " /\\:" "____" (p3d-s "nombre")) "_P3D_memoria.txt"))
  (if (setq f (open fn "w"))
    (progn
      (write-line "==================================================================" f)
      (write-line (strcat " PORTICO3D v" *p3d-ver* "  -  MEMORIA DE CALCULO RESUMIDA") f)
      (write-line "==================================================================" f)
      (write-line (strcat " Proyecto   : " (p3d-s "nombre") "   Proyectista: " (p3d-s "autor")) f)
      (write-line (strcat " Tipologia  : " (nth (p3d-i "tipo") *p3d-tipos*)) f)
      (write-line (strcat " Normativa  : " (nth (p3d-i "norma") *p3d-normas*)) f)
      (write-line (strcat " Acero      : " (car (p3d-acero)) "  Fy = " (p3d-f (/ (p3d-fy) 1000.0) 0) " MPa") f)
      (write-line (strcat " Apoyos     : " (if (= (p3d-s "apoyo") "E") "Empotrados (6 GDL restringidos)" "Articulados (3 traslaciones restringidas)")) f)
      (write-line (strcat " Barras     : " (itoa (length mem)) "   Nudos: " (itoa (p3d-nudos mem))) f)
      (write-line (strcat " Peso total : " (p3d-f (/ tot 1000.0) 2) " t") f)
      (write-line "------------------------------------------------------------------" f)
      (write-line " MAXIMA RELACION DE UTILIZACION POR ROL" f)
      (foreach x mx
        (write-line (strcat "   " (p3d-rpad (car x) 10) (p3d-rpad (p3d-s (car x)) 14) " U = " (p3d-f (cadr x) 3)
                            "  (" (caddr x) ")  " (p3d-estado (cadr x))) f))
      (if *p3d-serv*
        (progn
          (write-line "------------------------------------------------------------------" f)
          (write-line " ESTADOS LIMITE DE SERVICIO Y SISMO" f)
          (foreach s *p3d-serv*
            (write-line (strcat "   " (p3d-rpad (car s) 40) (p3d-f (cadr s) 4)
                                (if (> (caddr s) 0.0) (strcat "  <= " (p3d-f (caddr s) 4)) "") " " (cadddr s)) f))))
      (if hist
        (progn
          (write-line "------------------------------------------------------------------" f)
          (write-line " CAMBIOS DE PERFIL APLICADOS POR EL AUTODIMENSIONADO" f)
          (foreach h hist (write-line (strcat "   " h) f))))
      (write-line "------------------------------------------------------------------" f)
      (write-line " Nota: verificacion de predimensionamiento. Requiere revision" f)
      (write-line " profesional independiente antes de su uso en obra." f)
      (close f))))

;;; ============================================================================
;;;  8. GENERACION DEL MODELO COMPLETO
;;; ============================================================================
(defun p3d-generar ( / t0 doc res mem rat hist mx ac nbor tot en r col cnt uf)
  (setq t0 (getvar "MILLISECS") uf (p3d-uf))
  (if (vlax-get-acad-object) (progn (setq doc (vla-get-ActiveDocument (vlax-get-acad-object))) (vla-StartUndoMark doc)))
  (princ "\nPORTICO3D: analizando y verificando ...")
  (setq res (p3d-dimensionar) mem (car res) rat (cadr res) hist (caddr res) mx (cadddr res))
  (setq nbor (p3d-borrar))
  (p3d-crear-capas)
  (princ (strcat "\nPORTICO3D: modelando " (itoa (length mem)) " barras ..."))
  (setq cnt 0)
  (foreach b mem
    (setq r (car (cdr (assoc (car b) rat)))
          col (if (p3d-on "color") (p3d-color r) nil)
          en (p3d-solido b (p3d-capa-tipo (cadr b)) col))
    (if en (p3d-xdata en (list (cons 1000 (car b)) (cons 1000 (cadr b)) (cons 1000 (caddr b))
                               (cons 1040 (p3d-dist (nth 3 b) (nth 4 b))) (cons 1040 r)
                               (cons 1000 (cadr (cdr (assoc (car b) rat)))))))
    (if (p3d-on "analit") (p3d-linea (nth 3 b) (nth 4 b) "P3D-ANALITICO" nil))
    (setq cnt (1+ cnt)))
  (if (p3d-ax-p) (p3d-limpiar-regiones))
  (if (or (p3d-on "placa") (p3d-on "ped")) (p3d-detalles-base (p3d-bases mem)))
  (setq tot (if (p3d-on "cotas") (progn (p3d-ejes-cotas) (p3d-cuadro mem rat mx))
              (p3d-sum (mapcar 'cadddr (p3d-metrado mem)))))
  (if (p3d-on "rep") (p3d-reporte mem rat hist mx tot))
  (p3d-guardar-cfg)
  (setq *p3d-ult* (list mem rat mx))
  (if doc (vla-EndUndoMark doc))
  (if (and (p3d-on "iso") (not *p3d-sin-vista*))
    (progn (command "_.-VIEW" "_SEISO") (command "_.VSCURRENT" "_Realistic")))
  (if (not *p3d-sin-vista*) (command "_.ZOOM" "_E"))
  (princ (strcat "\nPORTICO3D: " (itoa cnt) " barras, " (itoa (p3d-nudos mem)) " nudos, "
                 (p3d-f (/ tot 1000.0) 2) " t de acero. Entidades previas borradas: " (itoa nbor)
                 ". Tiempo: " (p3d-f (/ (- (getvar "MILLISECS") t0) 1000.0) 1) " s"))
  (foreach x mx (princ (strcat "\n   " (p3d-rpad (car x) 9) (p3d-rpad (p3d-s (car x)) 13) " Umax = " (p3d-f (cadr x) 2)
                               "  " (p3d-estado (cadr x)))))
  (if hist (progn (princ "\n   Cambios por autodimensionado:") (foreach h hist (princ (strcat "\n     " h)))))
  (if (and (not (p3d-on "auto")) (vl-some '(lambda (x) (> (cadr x) 1.0)) mx))
    (princ "\n   AVISO: hay barras No conformes. Active 'Aceptar sugerencias de perfil' para autodimensionar."))
  (princ))

;;; ============================================================================
;;;  9. CONFIGURACION
;;; ============================================================================
(defun p3d-cfg-ruta () (strcat (getvar "TEMPPREFIX") "portico3d.cfg"))
(defun p3d-guardar-cfg-en (fn / f) (if (setq f (open fn "w")) (progn (prin1 *p3d-par* f) (close f) T)))
(defun p3d-leer-cfg-de (fn / f d)
  (if (and fn (findfile fn) (setq f (open fn "r")))
    (progn (setq d (vl-catch-all-apply 'read (list (read-line f)))) (close f)
           (if (and (listp d) (assoc "luces" d)) (progn (setq *p3d-par* d) T)))))
(defun p3d-guardar-cfg () (p3d-guardar-cfg-en (p3d-cfg-ruta)))
(defun p3d-leer-cfg () (p3d-leer-cfg-de (p3d-cfg-ruta)))

;;; ============================================================================
;;;  10. INTERFAZ DCL MODULAR
;;; ============================================================================
(defun p3d-dcl-ruta ( / r)
  (setq r (findfile "PORTICO3D.dcl"))
  (if (and (null r) (getenv "P3D_DCL") (findfile (getenv "P3D_DCL"))) (setq r (getenv "P3D_DCL")))
  (if (null r)
    (progn (alert "No se encontro PORTICO3D.dcl en las rutas de soporte.\nIndique su ubicacion.")
           (setq r (getfiled "Ubicar PORTICO3D.dcl" "" "dcl" 0))
           (if r (setenv "P3D_DCL" r))))
  r)

;; ---- graficos en mosaicos de imagen
(defun p3d-img-fondo (key col / ) (start_image key) (fill_image 0 0 (dimx_tile key) (dimy_tile key) col) (end_image))
;; Banda de cabecera: fondo azul marino, logotipo isometrico de tres porticos,
;; bloques de color de los tres modulos y linea de acento del modulo activo.
(defun p3d-banner (col / w h k x0 y0 yb yt yr dx dy pts prev bw)
  (setq w (dimx_tile "banner") h (dimy_tile "banner"))
  (start_image "banner")
  (fill_image 0 0 w h 176)                         ; azul marino
  (fill_image 0 0 w 2 150)                         ; filete superior
  (fill_image 0 (- h 4) w 4 col)                   ; acento del modulo activo
  ;; logotipo: tres porticos a dos aguas en perspectiva
  (setq yb (- h 8) yt (fix (* 0.42 h)) yr (fix (* 0.16 h)) prev nil k 0)
  (repeat 3
    (setq dx (* k 12) dy (* k -4) x0 (+ 14 dx))
    (setq pts (list (list x0 (+ yb dy)) (list x0 (+ yt dy)) (list (+ x0 24) (+ yr dy))
                    (list (+ x0 48) (+ yt dy)) (list (+ x0 48) (+ yb dy))))
    (mapcar '(lambda (a b) (vector_image (car a) (cadr a) (car b) (cadr b) (if (= k 2) 7 4)))
            (reverse (cdr (reverse pts))) (cdr pts))
    (if prev (mapcar '(lambda (a b) (vector_image (car a) (cadr a) (car b) (cadr b) 151)) (cdr prev) (cdr pts)))
    (setq prev pts k (1+ k)))
  (vector_image 26 (+ yb -4) 62 yt 1)             ; diagonal de arriostre
  ;; bloques de los modulos (azul, morado, naranja)
  (setq bw 26 k 0)
  (foreach c '(150 200 30)
    (fill_image (- w (* (- 3 k) (+ bw 6)) 4) 8 bw (- h 18) c)
    (if (= c col) (fill_image (- w (* (- 3 k) (+ bw 6)) 4) (- h 9) bw 3 7))
    (setq k (1+ k)))
  ;; trama tecnica tenue
  (setq k 0)
  (repeat 10 (vector_image (+ 120 (* k 40)) (- h 6) (+ 150 (* k 40)) 4 177) (setq k (1+ k)))
  (end_image))
(defun p3d-chips (act / k col)
  (setq k 1)
  (foreach key '("ch1" "ch2" "ch3")
    (setq col (cond ((= k act) (nth (1- k) '(150 200 30)))
                    ((p3d-err-mod (p3d-validar) k) 12)
                    (T 92)))
    (p3d-img-fondo key col) (setq k (1+ k))))

;; Vista previa isometrica (alambrica) de la geometria actual
(defun p3d-preview (key / mem w h u v umin umax vmin vmax sc ox oy c30 s30 col proj x y z res)
  (setq w (dimx_tile key) h (dimy_tile key) c30 0.8660254 s30 0.5)
  (setq res (vl-catch-all-apply 'p3d-geometria nil))
  (start_image key)
  (fill_image 0 0 w h 250)
  (if (and (not (vl-catch-all-error-p res)) res)
    (progn
      (setq mem res umin 1e9 umax -1e9 vmin 1e9 vmax -1e9)
      (foreach b mem
        (foreach p (list (nth 3 b) (nth 4 b))
          (setq u (* c30 (- (car p) (cadr p))) v (+ (* s30 (+ (car p) (cadr p))) (caddr p))
                umin (min umin u) umax (max umax u) vmin (min vmin v) vmax (max vmax v))))
      (setq sc (min (/ (- w 16) (max 1e-3 (- umax umin))) (/ (- h 16) (max 1e-3 (- vmax vmin))))
            ox (- (/ w 2.0) (* sc (/ (+ umin umax) 2.0))) oy (+ (/ h 2.0) (* sc (/ (+ vmin vmax) 2.0))))
      (foreach b mem
        (setq col (cdr (assoc (cadr b) '(("PILAR" . 4) ("VIGA" . 2) ("VOLADO" . 40) ("CORREA" . 252)
                                          ("AMARRE" . 3) ("CUMBRERA" . 94) ("ARR-TECHO" . 1) ("ARR-PARED" . 1)
                                          ("TENSOR" . 9) ("HASTIAL" . 5) ("VIGA-SEC" . 30) ("VIGUETA" . 252)))))
        (setq proj (mapcar '(lambda (p) (list (fix (+ ox (* sc c30 (- (car p) (cadr p)))))
                                              (fix (- oy (* sc (+ (* s30 (+ (car p) (cadr p))) (caddr p)))))))
                           (list (nth 3 b) (nth 4 b))))
        (vector_image (car (car proj)) (cadr (car proj)) (car (cadr proj)) (cadr (cadr proj)) col))
      ;; triedro de referencia X (rojo), Y (verde), Z (azul)
      (vector_image 10 (- h 10) 26 (- h 18) 1) (vector_image 10 (- h 10) 0 (- h 16) 3)
      (vector_image 10 (- h 10) 10 (- h 28) 5))
    (progn (vector_image 10 10 (- w 10) (- h 10) 1) (vector_image 10 (- h 10) (- w 10) 10 1)))
  (end_image)
  res)

;; Dibujo de la seccion transversal del pilar
(defun p3d-dib-seccion (key nom / rec pts w h sc ox oy k p q)
  (setq w (dimx_tile key) h (dimy_tile key) rec (p3d-perfil nom))
  (start_image key) (fill_image 0 0 w h 250)
  (if (and rec (setq pts (p3d-contorno rec)))
    (progn
      (setq sc (/ (* 0.8 h) (max (p3d-pp rec "d") (p3d-pp rec "bf"))) ox (/ w 2.0) oy (/ h 2.0) k 0)
      (vector_image 4 (fix oy) (- w 4) (fix oy) 251) (vector_image (fix ox) 2 (fix ox) (- h 2) 251)
      (repeat (length pts)
        (setq p (nth k pts) q (nth (rem (1+ k) (length pts)) pts))
        (vector_image (fix (+ ox (* sc (car p)))) (fix (- oy (* sc (cadr p))))
                      (fix (+ ox (* sc (car q)))) (fix (- oy (* sc (cadr q)))) 4)
        (setq k (1+ k)))))
  (end_image))

;; Simbolo de apoyo (empotrado / articulado)
(defun p3d-dib-apoyo ( / w h cx)
  (setq w (dimx_tile "gdl") h (dimy_tile "gdl") cx (/ w 2))
  (start_image "gdl") (fill_image 0 0 w h 250)
  (vector_image cx 4 cx (- h 20) 4)
  (if (= (p3d-s "apoyo") "E")
    (progn (fill_image (- cx 22) (- h 20) 44 6 30)
           (foreach dx '(-20 -10 0 10 20) (vector_image (+ cx dx) (- h 14) (+ cx dx -8) (- h 6) 8)))
    (progn (vector_image cx (- h 20) (- cx 14) (- h 8) 30) (vector_image cx (- h 20) (+ cx 14) (- h 8) 30)
           (vector_image (- cx 14) (- h 8) (+ cx 14) (- h 8) 30)
           (foreach dx '(-12 -4 4 12) (vector_image (+ cx dx) (- h 8) (+ cx dx -6) (- h 3) 8))))
  (end_image))

;; ---- utilidades de mosaicos
(defun p3d-fill-list (key lst val / i)
  (start_list key) (mapcar 'add_list lst) (end_list)
  (set_tile key val))
(defun p3d-fill-perf (key rol / l i)
  (setq l (p3d-lista-rol rol) i (vl-position (p3d-s rol) l))
  (p3d-fill-list key l (itoa (if i i 0))))
(defun p3d-leer-perf (key rol) (p3d-set rol (nth (atoi (get_tile key)) (p3d-lista-rol rol))))
(defun p3d-msg-errores (m / l)
  (setq l (p3d-err-mod (p3d-validar) m))
  (set_tile "error" (if l (car l) "")))

;; ---- PANEL PRINCIPAL
(defun p3d-resumen ( / mem met l)
  (setq mem (vl-catch-all-apply 'p3d-geometria nil) l nil)
  (if (vl-catch-all-error-p mem) (setq mem nil))
  (setq l (list (strcat "Proyecto\t" (p3d-s "nombre"))
                (strcat "Tipologia\t" (if (p3d-nave-p) "Nave a dos aguas" "Edificio multinivel"))
                (strcat "Acero\t" (car (p3d-acero)))
                (strcat "Planta (m)\t" (p3d-f (p3d-sum (p3d-luces (p3d-s "luces"))) 1) " x "
                        (p3d-f (if (p3d-nave-p) (* (max 0 (1- (p3d-i "npor"))) (p3d-n "sep")) (p3d-sum (p3d-luces (p3d-s "vanosy")))) 1))
                (strcat "Apoyos\t" (if (= (p3d-s "apoyo") "E") "Empotrados" "Articulados"))))
  (if mem
    (progn
      (setq met (p3d-metrado mem))
      (setq l (append l (list (strcat "Barras / nudos\t" (itoa (length mem)) " / " (itoa (p3d-nudos mem))))))
      (foreach m met (setq l (append l (list (strcat "  " (car m) "\t" (itoa (cadr m)) " und  " (p3d-f (caddr m) 1) " m")))))
      (setq l (append l (list (strcat "Peso estimado\t" (p3d-f (/ (p3d-sum (mapcar 'cadddr met)) 1000.0) 2) " t"))))))
  (start_list "resumen") (mapcar 'add_list l) (end_list)
  mem)
(defun p3d-dlg-main (id / r errs)
  (if (not (new_dialog "p3d_main" id)) (exit))
  (p3d-banner 150)
  (foreach k '(1 2 3)
    (p3d-img-fondo (strcat "st" (itoa k)) (if (p3d-err-mod (p3d-validar) k) 12 92)))
  (p3d-resumen)
  (p3d-preview "prev")
  (set_tile "t_prev" (strcat "Vista SE isometrica  |  " (if (p3d-nave-p) "nave industrial" "edificio aporticado")))
  (action_tile "b_m1" "(done_dialog 11)")
  (action_tile "b_m2" "(done_dialog 12)")
  (action_tile "b_m3" "(done_dialog 13)")
  (action_tile "b_save" "(done_dialog 40)")
  (action_tile "b_load" "(done_dialog 41)")
  (action_tile "b_help" "(done_dialog 42)")
  (action_tile "accept" "(p3d-main-aceptar)")
  (action_tile "cancel" "(done_dialog 0)")
  (start_dialog))
(defun p3d-main-aceptar ( / errs)
  (setq errs (p3d-validar))
  (if errs (set_tile "error" (strcat "Modulo " (itoa (car (car errs))) ": " (cdr (car errs))))
    (done_dialog 1)))

;; ---- MODULO 1
(defun p3d-dlg-proy (id)
  (if (not (new_dialog "p3d_proy" id)) (exit))
  (p3d-banner 150) (p3d-chips 1)
  (set_tile "t_sub" "Datos generales del proyecto, material y perfiles de cada familia de barras")
  (set_tile "nombre" (p3d-s "nombre")) (set_tile "autor" (p3d-s "autor"))
  (p3d-fill-list "tipo" *p3d-tipos* (p3d-s "tipo"))
  (p3d-fill-list "norma" *p3d-normas* (p3d-s "norma"))
  (p3d-fill-list "unid" (mapcar 'car *p3d-unid*) (p3d-s "unid"))
  (p3d-fill-list "acero" (mapcar 'car *p3d-aceros*) (p3d-s "acero"))
  (foreach r '("pilar" "viga" "amarre" "correa" "diag" "tensor" "hastial") (p3d-fill-perf r r))
  (p3d-proy-info "pilar")
  (mode_tile "b_prev" 1)
  (action_tile "acero" "(p3d-set \"acero\" $value) (p3d-proy-info nil)")
  (foreach r '("pilar" "viga" "amarre" "correa" "diag" "tensor" "hastial")
    (action_tile r (strcat "(p3d-leer-perf \"" r "\" \"" r "\") (p3d-proy-info \"" r "\")")))
  (action_tile "b_menu" "(p3d-proy-leer) (done_dialog 30)")
  (action_tile "b_next" "(p3d-proy-leer) (p3d-salir-modulo 1 22)")
  (action_tile "cancel" "(done_dialog 0)")
  (start_dialog))
(defun p3d-proy-info (rol / a rec)
  (setq a (p3d-acero))
  (set_tile "t_acero" (strcat "Fy = " (p3d-f (cadr a) 0) " MPa     Fu = " (p3d-f (caddr a) 0) " MPa     phi(compresion) = 0.90"))
  (if rol
    (progn
      (setq rec (p3d-perfil (p3d-s rol)))
      (set_tile "t_perf1" (strcat "Perfil seleccionado (" rol "): " (car rec)))
      (set_tile "t_perf2" (strcat "d = " (p3d-f (p3d-pp rec "d") 0) " mm   bf = " (p3d-f (p3d-pp rec "bf") 0)
                                  " mm   A = " (p3d-f (p3d-pp rec "A") 2) " cm2"))
      (set_tile "t_perf3" (strcat "Ix = " (p3d-f (p3d-pp rec "Ix") 0) " cm4   ry = " (p3d-f (p3d-pp rec "ry") 2)
                                  " cm   masa = " (p3d-f (p3d-pp rec "masa") 1) " kg/m"))))
  (p3d-dib-seccion "secc" (p3d-s "pilar")))
(defun p3d-proy-leer ()
  (p3d-set "nombre" (get_tile "nombre")) (p3d-set "autor" (get_tile "autor"))
  (foreach k '("tipo" "norma" "unid" "acero") (p3d-set k (get_tile k)))
  (foreach r '("pilar" "viga" "amarre" "correa" "diag" "tensor" "hastial") (p3d-leer-perf r r)))
(defun p3d-salir-modulo (m code / l)
  (setq l (p3d-err-mod (p3d-validar) m))
  (if l (set_tile "error" (strcat (car l) "  (corrija para continuar)")) (done_dialog code)))

;; ---- MODULO 2
(setq *p3d-keys-geom* '("luces" "npor" "sep" "vanosy" "h" "pend" "alero" "npis" "hpis" "sepc" "sh" "hped"))
(setq *p3d-tgl-geom*  '("cumb" "amar" "hast" "placa" "ped"))
(defun p3d-dlg-geom (id)
  (if (not (new_dialog "p3d_geom" id)) (exit))
  (p3d-banner 200) (p3d-chips 2)
  (set_tile "t_sub" "Dimensiones en X (luces), Y (porticos o vanos) y Z (alturas); elementos secundarios y detalles")
  (foreach k *p3d-keys-geom* (set_tile k (p3d-s k)))
  (foreach k *p3d-tgl-geom* (set_tile k (p3d-s k)))
  (p3d-fill-list "ntens" *p3d-ntens* (p3d-s "ntens"))
  (p3d-fill-list "perno" (mapcar 'car *p3d-pernos*) (p3d-s "perno"))
  (p3d-geom-modo)
  (p3d-geom-vivo)
  (foreach k (append *p3d-keys-geom* *p3d-tgl-geom* '("ntens" "perno"))
    (action_tile k "(p3d-geom-leer) (p3d-geom-vivo)"))
  (action_tile "b_prev" "(p3d-geom-leer) (done_dialog 21)")
  (action_tile "b_menu" "(p3d-geom-leer) (done_dialog 30)")
  (action_tile "b_next" "(p3d-geom-leer) (p3d-salir-modulo 2 22)")
  (action_tile "cancel" "(done_dialog 0)")
  (start_dialog))
(defun p3d-geom-modo ( / nave)
  (setq nave (p3d-nave-p))
  (foreach k '("npor" "sep" "pend" "alero" "cumb" "amar" "hast" "sh" "ntens") (mode_tile k (if nave 0 1)))
  (foreach k '("vanosy" "npis" "hpis") (mode_tile k (if nave 1 0))))
(defun p3d-geom-leer ()
  (foreach k *p3d-keys-geom* (p3d-set k (get_tile k)))
  (foreach k *p3d-tgl-geom* (p3d-set k (get_tile k)))
  (p3d-set "ntens" (get_tile "ntens")) (p3d-set "perno" (get_tile "perno")))
(defun p3d-geom-vivo ( / mem luces W hmax)
  (setq mem (if (p3d-err-mod (p3d-validar) 2) nil (p3d-preview "prevg")))
  (if (null mem) (p3d-img-fondo "prevg" 250))
  (p3d-msg-errores 2)
  (setq luces (p3d-luces (p3d-s "luces")) W (p3d-sum luces))
  (set_tile "t_dim1" (strcat "Ancho X = " (p3d-f W 2) " m   Largo Y = "
                             (p3d-f (if (p3d-nave-p) (* (max 0 (1- (p3d-i "npor"))) (p3d-n "sep")) (p3d-sum (p3d-luces (p3d-s "vanosy")))) 2) " m"))
  (setq hmax (if (p3d-nave-p) (+ (p3d-n "h") (* (/ (p3d-n "pend") 100.0) (/ W 2.0)))
                             (+ (p3d-n "h") (* (1- (max 1 (p3d-i "npis"))) (p3d-n "hpis")))))
  (set_tile "t_dim2" (strcat "Altura maxima Z = " (p3d-f hmax 2) " m"))
  (set_tile "t_dim3" (if mem (strcat "Barras: " (itoa (length mem)) "   Nudos: " (itoa (p3d-nudos mem))) "Corrija los datos para ver el modelo")))

;; ---- MODULO 3
(setq *p3d-keys-carg* '("cm" "cv" "viento" "lb" "k"))
(setq *p3d-tgl-carg*  '("auto" "color" "cotas" "analit" "rep" "iso"))
(defun p3d-dlg-carg (id)
  (if (not (new_dialog "p3d_carg" id)) (exit))
  (p3d-banner 30) (p3d-chips 3)
  (set_tile "t_sub" "Condicion de apoyo, grados de libertad, acciones de diseno y criterios de arriostramiento")
  (foreach k *p3d-keys-carg* (set_tile k (p3d-s k)))
  (foreach k *p3d-tgl-carg* (set_tile k (p3d-s k)))
  (set_tile "apoyo" (if (= (p3d-s "apoyo") "E") "ap_emp" "ap_art"))
  (p3d-fill-list "zona" (mapcar 'car *p3d-zonas*) (p3d-s "zona"))
  (p3d-fill-list "suelo" *p3d-suelos* (p3d-s "suelo"))
  (p3d-fill-list "uso" (mapcar 'car *p3d-usos*) (p3d-s "uso"))
  (p3d-fill-list "sist" (mapcar 'car *p3d-sist*) (p3d-s "sist"))
  (p3d-fill-list "arr" *p3d-arr* (p3d-s "arr"))
  (p3d-fill-list "arrtipo" *p3d-arrt* (p3d-s "arrtipo"))
  (p3d-fill-list "flecha" (mapcar 'car *p3d-flecha*) (p3d-s "flecha"))
  (p3d-carg-gdl)
  (foreach k '("apoyo" "zona" "suelo" "uso" "sist" "arr" "arrtipo" "flecha")
    (action_tile k "(p3d-carg-leer) (p3d-carg-gdl)"))
  (foreach k (append *p3d-keys-carg* *p3d-tgl-carg*) (action_tile k "(p3d-carg-leer) (p3d-msg-errores 3)"))
  (action_tile "b_prev" "(p3d-carg-leer) (done_dialog 21)")
  (action_tile "b_menu" "(p3d-carg-leer) (done_dialog 30)")
  (action_tile "b_next" "(p3d-carg-leer) (p3d-main-aceptar)")
  (action_tile "cancel" "(done_dialog 0)")
  (start_dialog))
(defun p3d-carg-leer ()
  (foreach k *p3d-keys-carg* (p3d-set k (get_tile k)))
  (foreach k *p3d-tgl-carg* (p3d-set k (get_tile k)))
  (p3d-set "apoyo" (if (= (get_tile "apoyo") "ap_art") "A" "E"))
  (foreach k '("zona" "suelo" "uso" "sist" "arr" "arrtipo" "flecha") (p3d-set k (get_tile k))))
(defun p3d-carg-gdl ( / mem nn nb ngl z s u r0)
  (setq mem (vl-catch-all-apply 'p3d-geometria nil))
  (if (vl-catch-all-error-p mem) (setq mem nil))
  (setq nn (if mem (p3d-nudos mem) 0) nb (if mem (length (p3d-bases mem)) 0))
  (if (= (p3d-s "apoyo") "E")
    (progn (set_tile "t_gdl1" "Restringidos en la base: Ux  Uy  Uz  Rx  Ry  Rz")
           (set_tile "t_gdl2" "Libres en la base: ninguno  (6 reacciones por apoyo)")
           (setq ngl (- (* 6 nn) (* 6 nb))))
    (progn (set_tile "t_gdl1" "Restringidos en la base: Ux  Uy  Uz")
           (set_tile "t_gdl2" "Libres en la base: Rx  Ry  Rz  (3 reacciones por apoyo)")
           (setq ngl (- (* 6 nn) (* 3 nb)))))
  (set_tile "t_gdl3" (strcat "Nudos: " (itoa nn) "   Apoyos: " (itoa nb) "   GDL libres del modelo 3D: " (itoa ngl)))
  (p3d-dib-apoyo)
  (setq z (p3d-nth-safe (p3d-i "zona") *p3d-zonas* (caddr *p3d-zonas*))
        s (nth (p3d-i "suelo") (caddr z)) u (cadr (p3d-nth-safe (p3d-i "uso") *p3d-usos* (last *p3d-usos*)))
        r0 (cadr (p3d-nth-safe (p3d-i "sist") *p3d-sist* (car *p3d-sist*))))
  (set_tile "t_sis" (strcat "Z=" (p3d-f (cadr z) 2) "  U=" (p3d-f u 1) "  C=2.5  S=" (p3d-f s 2) "  R=" (p3d-f r0 0)
                            "   ZUCS/R = " (p3d-f (/ (* (cadr z) u 2.5 s) r0) 3)))
  (p3d-msg-errores 3))

;; ---- AYUDA
(defun p3d-ayuda (id / l)
  (setq l '("PORTICO3D - Generador parametrico de porticos de acero 3D"
            "" "1. Proyecto y Materiales: nombre, tipologia, norma, unidad, acero y perfiles."
            "2. Geometria: luces en X (lista o n*L), porticos en Y, alturas en Z,"
            "   pendiente, alero volado, correas, tensores, hastiales y detalles de base."
            "3. Cargas y Criterios: apoyo (empotrado / articulado) y sus grados de libertad,"
            "   cargas E.020, sismo E.030, viento, Lb, K, flecha y opciones de salida."
            "" "El indicador de cada modulo se pone verde cuando sus datos son validos."
            "GENERAR ejecuta: geometria -> analisis matricial -> verificacion AISC 360"
            "-> autodimensionado (opcional) -> solidos 3D -> capas, cotas y reportes."
            "" "Comandos: PORTICO3D, P3DR (regenerar), P3DINFO (consultar barra),"
            "P3DBORRAR (limpiar modelo), P3DDEMO (caso de estudio)."
            "" "Colores por utilizacion: verde <= 0.90, amarillo <= 1.00, rojo > 1.00."
            "Los resultados son de predimensionamiento y requieren revision profesional."))
  (if (new_dialog "p3d_help" id)
    (progn (p3d-banner 150) (start_list "ayuda") (mapcar 'add_list l) (end_list)
           (action_tile "accept" "(done_dialog 1)") (start_dialog))))

;; ---- BUCLE DE NAVEGACION ENTRE MODULOS
(defun p3d-dialogo ( / dcl id code sec fn)
  (setq dcl (p3d-dcl-ruta))
  (if (or (null dcl) (< (setq id (load_dialog dcl)) 0)) (progn (alert "No se pudo cargar PORTICO3D.dcl") (exit)))
  (setq sec 0 code 30)
  (while (not (member code '(0 1)))
    (setq code (cond ((= sec 1) (p3d-dlg-proy id)) ((= sec 2) (p3d-dlg-geom id))
                     ((= sec 3) (p3d-dlg-carg id)) (T (p3d-dlg-main id))))
    (cond ((member code '(11 12 13)) (setq sec (- code 10)))
          ((= code 30) (setq sec 0))
          ((= code 21) (setq sec (max 1 (1- sec))))
          ((= code 22) (setq sec (min 3 (1+ sec))))
          ((= code 40) (if (setq fn (getfiled "Guardar configuracion" (strcat (p3d-dir) (p3d-s "nombre")) "p3d" 1))
                         (p3d-guardar-cfg-en fn)) (setq sec 0))
          ((= code 41) (if (setq fn (getfiled "Cargar configuracion" (p3d-dir) "p3d" 0))
                         (if (not (p3d-leer-cfg-de fn)) (alert "Archivo de configuracion no valido."))) (setq sec 0))
          ((= code 42) (p3d-ayuda id) (setq sec 0))))
  (unload_dialog id)
  code)

;;; ============================================================================
;;;  11. MANEJO DE ERRORES Y COMANDOS
;;; ============================================================================
(defun p3d-ini ()
  (setq *p3d-olderr* *error* *error* p3d-error
        *p3d-vars* (mapcar '(lambda (v) (cons v (getvar v))) '("CMDECHO" "OSMODE" "CLAYER")))
  (setvar "CMDECHO" 0) (setvar "OSMODE" 0)
  (if (/= (getvar "TILEMODE") 1) (setvar "TILEMODE" 1)))       ; R-23 espacio modelo
(defun p3d-fin ()
  (foreach v *p3d-vars* (vl-catch-all-apply 'setvar (list (car v) (cdr v))))
  (setq *error* *p3d-olderr*))
(defun p3d-error (msg)
  (if (not (member msg '("Function cancelled" "quit / exit abort" "Funcion cancelada")))
    (princ (strcat "\nPORTICO3D error: " msg)))
  (vl-catch-all-apply 'p3d-limpiar-regiones nil)
  (if (vlax-get-acad-object) (vl-catch-all-apply 'vla-EndUndoMark (list (vla-get-ActiveDocument (vlax-get-acad-object)))))
  (p3d-fin) (princ))

(defun c:PORTICO3D ( / code w)
  (p3d-ini)
  (p3d-leer-cfg)
  (foreach d *p3d-def* (if (not (assoc (car d) *p3d-par*)) (p3d-set (car d) (cdr d))))
  (setq code (p3d-dialogo))
  (if (= code 1)
    (progn (if (setq w (p3d-advertencias)) (foreach x w (princ (strcat "\nAdvertencia " x))))
           (p3d-generar))
    (princ "\nPORTICO3D cancelado."))
  (p3d-fin) (princ))

(defun c:P3DR ( / errs)
  (p3d-ini) (p3d-leer-cfg)
  (if (setq errs (p3d-validar)) (alert (strcat "Configuracion invalida:\n" (cdr (car errs)))) (p3d-generar))
  (p3d-fin) (princ))

(defun c:P3DBORRAR () (p3d-ini) (princ (strcat "\n" (itoa (p3d-borrar)) " entidades eliminadas.")) (p3d-fin) (princ))

(defun c:P3DINFO ( / s xd d)
  (if (setq s (entsel "\nSeleccione una barra del modelo PORTICO3D: "))
    (progn
      (setq xd (cdr (assoc -3 (entget (car s) (list *p3d-app*)))))
      (if xd
        (progn (setq d (mapcar 'cdr (cdr (car xd))))
               (alert (strcat "BARRA " (nth 0 d) "\n\nTipo: " (nth 1 d) "\nPerfil: " (nth 2 d)
                              "\nLongitud: " (p3d-f (nth 3 d) 3) " m\nRelacion de utilizacion: " (p3d-f (nth 4 d) 3)
                              "\nCombinacion que gobierna: " (nth 5 d) "\nEstado: " (p3d-estado (nth 4 d)))))
        (princ "\nLa entidad no pertenece al modelo PORTICO3D."))))
  (princ))

;; Caso de estudio sin dialogo (nave 18 m, 5 porticos a 6 m, S355)
(defun c:P3DDEMO ()
  (p3d-ini)
  (setq *p3d-par* (mapcar '(lambda (x) (cons (car x) (cdr x))) *p3d-def*))
  (p3d-generar)
  (p3d-fin) (princ))

(princ "\nPORTICO3D v2.0 cargado.  Comandos: PORTICO3D, P3DR, P3DINFO, P3DBORRAR, P3DDEMO")
(princ)
