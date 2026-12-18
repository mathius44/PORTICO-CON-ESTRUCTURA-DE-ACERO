# Fundamento teórico de PORTICO3D

Este documento resume los métodos y las ecuaciones que implementa el motor de cálculo (`js/engine/`). Describe lo que el programa hace, incluidas sus simplificaciones. Todo es un predimensionamiento que debe ser revisado por un profesional.

Unidades: kN, m y kPa en el cálculo; mm y MPa para el acero. Módulo de elasticidad $E = 2.0\times10^{8}$ kPa y gravedad $g = 9.81\ \mathrm{m/s^2}$.

## Índice

1. [Alcance y flujo](#1-alcance-y-flujo)
2. [Cargas](#2-cargas)
3. [Combinaciones LRFD](#3-combinaciones-lrfd)
4. [Análisis por rigidez directa](#4-análisis-por-rigidez-directa)
5. [Envolvente por barra](#5-envolvente-por-barra)
6. [Verificaciones AISC 360-22](#6-verificaciones-aisc-360-22)
7. [Estados límite de servicio](#7-estados-límite-de-servicio)
8. [Sismo estático E.030](#8-sismo-estático-e030)
9. [Autodimensionado](#9-autodimensionado)
10. [Aceros y catálogo](#10-aceros-y-catálogo)

## 1. Alcance y flujo

El programa trata dos tipologías: la **nave industrial a dos aguas** y el **edificio aporticado multinivel**. Solo la nave se analiza matricialmente; el edificio usa relaciones de utilización heurísticas por áreas tributarias.

Flujo para la nave:

1. Validación de datos (reglas R-01 a R-24).
2. Geometría: nudos y barras de pilares, vigas, volados, correas, amarres, cumbrera, arriostres, tensores y hastiales.
3. Cargas por caso sobre el pórtico plano tipo.
4. Análisis matricial de cuatro casos simples (D, L, W, E).
5. Combinación LRFD, envolvente y verificación de cada barra.
6. Servicio, sismo y, si se solicita, autodimensionado.

## 2. Cargas

Se resuelven cuatro casos simples: carga permanente $D$, carga viva $L$, viento $W$ y sismo $E$. Con $s$ la separación entre pórticos (la mitad en los pórticos de extremo), $c_m$ y $c_v$ las cargas permanente y viva de cubierta por unidad de área, y $w_v$ el peso propio de la viga por metro:

$$
q_D = -\left[(c_m + w_c)\,s + w_v\right], \qquad q_L = -c_v\, s
$$

donde $w_c$ es el peso de las correas por unidad de área de cubierta. En los pilares el peso propio es $w_{pc} = \dfrac{m\,g}{1000}$ con $m$ en kg/m.

**Viento.** Con presión $q$ y coeficientes fijos del programa:

- Pilar de barlovento: $q_x = 0.8\,q\,s$.
- Pilar de sotavento: $q_x = 0.5\,q\,s$.
- Cubierta (succión): $q_z = +0.7\,q\,s$.

**Sismo.** Se aplica como fuerza horizontal nodal en la cabeza de cada pilar, $F = V/n_{col}$ (ver sección 8).

## 3. Combinaciones LRFD

Se evalúan seis combinaciones sobre los casos simples:

| Combinación | $D$ | $L$ | $W$ | $E$ |
|---|---|---|---|---|
| $1.4D$ | 1.4 | 0 | 0 | 0 |
| $1.2D + 1.6L$ | 1.2 | 1.6 | 0 | 0 |
| $1.2D + 1.0W + 0.5L$ | 1.2 | 0.5 | 1.0 | 0 |
| $0.9D + 1.0W$ | 0.9 | 0 | 1.0 | 0 |
| $1.2D + 1.0E + 0.5L$ | 1.2 | 0.5 | 0 | 1.0 |
| $0.9D + 1.0E$ | 0.9 | 0 | 0 | 1.0 |

Para algunos elementos secundarios la combinación gobernante está fijada en el código: correas con $1.2D+1.6L$ y succión con $0.9D+1.0W$, tensores con $1.2D+1.6L$, arriostres con $1.2D+1.0W+0.5L$ y hastiales con $0.9D+1.0W$.

Cargas de las correas:

$$
w_u = \max\left(1.4\,w_D,\ 1.2\,w_D + 1.6\,w_L\right), \qquad M_u = \frac{w_u\, c_a\, L_t^2}{8}
$$

con $w_D = c_m\, s_s + \dfrac{m\,g}{1000}$ y $w_L = c_v\, s_s$, siendo $s_s$ la separación de correas, $c_a = 1/\sqrt{1+i^2}$ el coseno del ángulo de la cubierta de pendiente $i$ y $L_t$ la luz entre apoyos.

## 4. Análisis por rigidez directa

Análisis lineal elástico de primer orden de un pórtico plano, con tres grados de libertad por nudo $(u_x,\ u_z,\ \theta_y)$ y barras de Euler-Bernoulli sin deformación por cortante. No se consideran efectos $P$-$\Delta$.

**Propiedades de la barra.** Con $A$ en cm² e $I_x$ en cm⁴:

$$
EA = E\,(A\cdot10^{-4}), \qquad EI = E\,(I_x\cdot10^{-8})
$$

**Matriz de rigidez local.** Con $a = EA/L$, $b = 12EI/L^3$, $c = 6EI/L^2$ y $d = 4EI/L$:

$$
\mathbf{k}_l =
\begin{bmatrix}
a & 0 & 0 & -a & 0 & 0 \\
0 & b & c & 0 & -b & c \\
0 & c & d & 0 & -c & d/2 \\
-a & 0 & 0 & a & 0 & 0 \\
0 & -b & -c & 0 & b & -c \\
0 & c & d/2 & 0 & -c & d
\end{bmatrix}
$$

**Transformación a coordenadas globales.** Con $c = (x_j-x_i)/L$ y $s = (z_j-z_i)/L$:

$$
\mathbf{k}_g = \mathbf{T}^{\mathsf T}\,\mathbf{k}_l\,\mathbf{T}
$$

Las matrices $\mathbf{k}_g$ se ensamblan en la matriz global $\mathbf{K}$.

**Fuerzas de empotramiento perfecto.** Para una carga uniforme con componentes axial $q_a$ y transversal $q_p$ en coordenadas locales:

$$
\mathbf{f}_e = \left[-\tfrac{q_a L}{2},\ -\tfrac{q_p L}{2},\ -\tfrac{q_p L^2}{12},\ -\tfrac{q_a L}{2},\ -\tfrac{q_p L}{2},\ +\tfrac{q_p L^2}{12}\right]^{\mathsf T}
$$

con $q_a = q_x c + q_z s$ y $q_p = -q_x s + q_z c$.

**Condiciones de contorno.** Base empotrada: se restringen $u_x$, $u_z$ y $\theta$. Base articulada: se restringen $u_x$ y $u_z$. Las cabezas quedan libres.

**Resolución.** Se resuelve el sistema reducido por eliminación gaussiana con pivoteo parcial:

$$
\mathbf{K}_{ff}\,\mathbf{u}_f = \mathbf{F}_f
$$

**Fuerzas de extremo.** Para cada barra y caso:

$$
\mathbf{f}_{loc} = \mathbf{k}_l\,\mathbf{T}\,\mathbf{u}_e + \mathbf{f}_e
$$

## 5. Envolvente por barra

Para cada una de las seis combinaciones se combinan las fuerzas de extremo y las cargas distribuidas, y se evalúa el momento en 11 estaciones $x = L\,k/10$, $k = 0,\dots,10$:

$$
M(x) = -M_1 + V_1\,x + \tfrac12\, q_p\, x^2
$$

Se toma $M_x = \max|M(x)|$. El axial de diseño es $N_c = \max(N_1,\ N_1 + q_a L,\ 0)$ y el cortante $V_m = \max\left(|V_1|,\ |V_1 + q_p L|\right)$. La relación de la barra es

$$
r = \max\left(H_1(N_c,\ P_c,\ M_x,\ M_c),\ \frac{V_m}{V_c}\right)
$$

y se conserva la combinación con mayor $r$. Estas estaciones son las que se dibujan en los diagramas de momento, cortante y axial.

Parámetros de pandeo en la envolvente:

- Pilar: $KL_x = K\,L$, $KL_y = \min(l_b,\ L)$, $L_b = \min(l_b,\ L)$.
- Viga: $KL_x = \dfrac{W}{2}\sqrt{1+i^2}$, $KL_y = l_b$, $L_b = l_b$.

Aquí $K$ es el factor de longitud efectiva (dato de entrada), $l_b$ la longitud arriostrada lateralmente y $W$ el ancho de la nave.

## 6. Verificaciones AISC 360-22

Todas las resistencias siguen el método LRFD. Se verifica la **utilización** $r = \text{demanda}/\text{capacidad}$.

### 6.1 Tracción (D2)

$$
\phi_t P_n = \min\left(0.90\,F_y\,A_g,\ 0.75\cdot0.75\,F_u\,A\right)
$$

La rotura se evalúa solo en barras redondas, sin tabla de área neta.

### 6.2 Compresión (E3)

Con $\lambda = \max\left(\dfrac{KL_x}{r_x},\ \dfrac{KL_y}{r_y}\right)$:

$$
F_e = \frac{\pi^2 E}{\lambda^2}, \qquad
F_{cr} =
\begin{cases}
0.658^{F_y/F_e}\,F_y & \lambda \le 4.71\sqrt{E/F_y} \\
0.877\,F_e & \lambda > 4.71\sqrt{E/F_y}
\end{cases}
$$

$$
\phi_c P_n = 0.90\,F_{cr}\,A_g
$$

### 6.3 Flexión (F2)

Con $r_{ts} = \dfrac{b_f}{\sqrt{12\left(1 + \dfrac{d\,t_w}{6\,b_f\,t_f}\right)}}$, la longitud plástica y la de pandeo lateral torsional son

$$
L_p = 1.76\, r_y \sqrt{\frac{E}{F_y}}, \qquad
L_r = \pi\, r_{ts}\sqrt{\frac{E}{0.7\,F_y}}
$$

y el momento nominal, con $M_p = F_y Z_x$:

$$
M_n =
\begin{cases}
M_p & L_b \le L_p \\
M_p - \left(M_p - 0.7\,F_y S_x\right)\dfrac{L_b - L_p}{L_r - L_p} & L_p < L_b \le L_r \\
\min\left(M_p,\ F_{cr}\,S_x\right),\quad F_{cr} = \dfrac{\pi^2 E}{(L_b/r_{ts})^2} & L_b > L_r
\end{cases}
$$

$$
\phi_b M_n = 0.90\,M_n
$$

Se toma $C_b = 1.0$ y no se calcula el pandeo local de ala ni de alma.

### 6.4 Cortante (G2)

$$
V_n = 0.6\,F_y\,d\,t_w
$$

El programa lo usa sin factor de reducción, equivalente a $\phi_v = 1.0$.

### 6.5 Interacción flexo-compresión (H1-1)

Con $a = P_r/\phi_c P_n$:

$$
H_1 =
\begin{cases}
a + \dfrac{8}{9}\,\dfrac{M_r}{\phi_b M_n} & a \ge 0.2 \quad \text{(H1-1a)} \\[2ex]
\dfrac{a}{2} + \dfrac{M_r}{\phi_b M_n} & a < 0.2 \quad \text{(H1-1b)}
\end{cases}
$$

### 6.6 Verificaciones por tipo de barra

- **Pilares, vigas, amarres, cumbrera, hastiales, tensores y diagonales del pórtico**: tomadas de la envolvente.
- **Correas y viguetas**: $r = M_u / (0.9\,F_y\,S_x)$. En succión, $M_u = |0.9\,w_D - 0.7\,q\,s_s|\,L_t^2/8$; si la correa es de perfil C con $t_f \le 4$ mm se usa un factor de 0.40 ($d \le 165$ mm) o 0.50 en lugar de $M_p$.
- **Tensores**: $r = P / (0.75\cdot0.75\,F_u\,A)$.
- **Arriostres**: en cruz, $r = N_d / \phi_t P_n$; en diagonal simple, $r = N_d / \phi_c P_n$. Se exige además $(L_t/r_y)/300 \le 1$, salvo en barras redondas.
- **Edificio**: viga con $M_u = w_u L^2/10$; pilar con $M_u = 0.05\,P$ y $H_1$.

**Estado.** Según la utilización máxima:

| $r$ | Estado |
|---|---|
| $\le 0.90$ | Conforme |
| $0.90 < r \le 1.00$ | Conforme con observación |
| $> 1.00$ | No conforme |

## 7. Estados límite de servicio

**Flecha de cumbrera.** Con las cargas sin mayorar, $\delta = \left|u_{z,D} + u_{z,L}\right|$ en la cumbrera, comparada con

$$
\delta_{adm} = \frac{L_{max}}{\lambda_f}, \qquad \lambda_f \in \{180,\ 240,\ 360\}
$$

**Deriva lateral.** Con el desplazamiento horizontal máximo de las cabezas de pilar bajo sismo:

$$
\Delta = 0.75\,R\,\frac{u_{x,E}}{h} \le 0.010
$$

siendo $h$ la altura del pilar y $R$ el coeficiente de reducción sísmica.

## 8. Sismo estático E.030

Cortante basal del pórtico:

$$
V = \frac{Z\,U\,C\,S}{R}\,\left(P_D + 0.25\,P_L\right)
$$

- $Z$: factor de zona (0.10, 0.25, 0.35 o 0.45).
- $U$: categoría de uso (1.5, 1.3 o 1.0).
- $C$: factor de amplificación, fijo en 2.5.
- $S$: factor de suelo según zona y tipo de suelo ($S_0$ a $S_3$).
- $R$: coeficiente de reducción del sistema estructural.
- $P_D = \sum L_b\,|q_{z,D}|$ y $P_L = \sum L_b\,|q_{z,L}|$ sobre las barras del pórtico.

La fuerza se reparte en partes iguales entre las cabezas de pilar. El programa no verifica $ZUCS/R \ge 0.125$, no usa factores de irregularidad y emplea el mismo $R$ en ambas direcciones.

## 9. Autodimensionado

Bucle de hasta 8 iteraciones:

1. Se construye la geometría y se verifica cada barra.
2. Se obtiene la utilización máxima por rol (pilar, viga, correa, etc.).
3. Si $r > 1.0$ en un rol, se sube al siguiente perfil de la misma serie (IPE, HEB, HEA, UPN, C, L o BR), el de menor masa que sea mayor que el actual.
4. Si la deriva supera 0.010 se sube el pilar; si la flecha supera el límite, se sube la viga.
5. Termina cuando no hay cambios o se alcanzan 8 iteraciones.

Cada cambio queda en un historial que se muestra en la interfaz.

## 10. Aceros y catálogo

| Acero | $F_y$ (MPa) | $F_u$ (MPa) |
|---|---|---|
| ASTM A36 | 250 | 400 |
| ASTM A572 Gr50 | 345 | 450 |
| ASTM A992 | 345 | 450 |
| EN S275 | 275 | 430 |
| EN S355 | 355 | 490 |

El catálogo interno contiene 44 perfiles: IPE, HEA, HEB, UPN, canales conformados en frío (C), ángulos (L) y barras redondas (BR), con sus propiedades geométricas en `js/engine/datos.js`.

## Referencias

- ANSI/AISC 360-22, *Specification for Structural Steel Buildings*.
- Norma Técnica E.030 *Diseño Sismorresistente* y E.090 *Estructuras Metálicas*, Reglamento Nacional de Edificaciones, Perú.
