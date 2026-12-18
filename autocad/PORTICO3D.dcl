// ============================================================================
//  PORTICO3D.DCL
//  Interfaz grafica modular del generador parametrico de porticos de acero 3D
//  Curso: Programacion Aplicada - Universidad Nacional del Santa - Unidad II
//
//  ESTRUCTURA DE LA INTERFAZ (navegacion tipo asistente / pestanas)
//    p3d_main   Panel principal: navegacion, estado de modulos, resumen y
//               vista previa isometrica en vivo del modelo.
//    p3d_proy   Modulo 1: Proyecto y Materiales.
//    p3d_geom   Modulo 2: Geometria espacial (X, Y, Z).
//    p3d_carg   Modulo 3: Cargas, apoyos, grados de libertad y criterios.
//
//  El color se obtiene con mosaicos de imagen (image) que el programa
//  rellena desde AutoLISP con fill_image / vector_image:
//    Azul (ACI 150)     -> Modulo 1  Proyecto y Materiales
//    Azul marino (176)  -> Banda de cabecera
//    Morado (ACI 200)   -> Modulo 2  Geometria
//    Naranja (ACI 30)   -> Modulo 3  Cargas y Criterios
//    Gris oscuro (250)  -> Fondo tecnico de las vistas previas
//
//  Texto solo ASCII (sin tildes) para compatibilidad con cualquier idioma
//  de AutoCAD.
// ============================================================================

// ---------------------------------------------------------------- PROTOTIPOS
p3d_nav : button {
  width = 34;
  fixed_width = true;
  alignment = left;
}

p3d_chip : image {
  width = 3;
  height = 1.5;
  fixed_width = true;
  fixed_height = true;
  color = 253;
}

p3d_eb : edit_box {
  edit_width = 9;
  edit_limit = 40;
  fixed_width = true;
  width = 44;
}

p3d_pl : popup_list {
  edit_width = 22;
  fixed_width = true;
  width = 48;
}

p3d_pls : popup_list {
  edit_width = 16;
  fixed_width = true;
  width = 44;
}

p3d_tg : toggle {
  fixed_width = false;
}

// Cabecera comun: banda de color + indicador de pasos (1 - 2 - 3)
p3d_header : column {
  : image {
    key = "banner";
    width = 100;
    height = 3.2;
    fixed_height = true;
    color = 250;
  }
  : row {
    fixed_width = true;
    alignment = centered;
    : image { key = "ch1"; width = 3; height = 1.3; fixed_width = true; fixed_height = true; color = 253; }
    : text  { key = "tx1"; label = "1  PROYECTO Y MATERIALES"; width = 27; }
    : image { key = "ch2"; width = 3; height = 1.3; fixed_width = true; fixed_height = true; color = 253; }
    : text  { key = "tx2"; label = "2  GEOMETRIA ESPACIAL"; width = 24; }
    : image { key = "ch3"; width = 3; height = 1.3; fixed_width = true; fixed_height = true; color = 253; }
    : text  { key = "tx3"; label = "3  CARGAS Y CRITERIOS"; width = 24; }
  }
  : text { key = "t_sub"; label = ""; alignment = centered; }
}

// Barra de navegacion inferior de los modulos
p3d_navbar : row {
  : button { key = "b_prev"; label = "<  Anterior";       width = 16; fixed_width = true; }
  : button { key = "b_menu"; label = "Menu principal";    width = 18; fixed_width = true; }
  : spacer { width = 20; }
  : button { key = "b_next"; label = "Siguiente  >";      width = 22; fixed_width = true; is_default = true; }
  : button { key = "cancel"; label = "Cancelar";          width = 12; fixed_width = true; is_cancel = true; }
}

// Barra de navegacion del ultimo modulo (finaliza y genera)
p3d_navbar_fin : row {
  : button { key = "b_prev"; label = "<  Anterior";       width = 16; fixed_width = true; }
  : button { key = "b_menu"; label = "Menu principal";    width = 18; fixed_width = true; }
  : spacer { width = 20; }
  : button { key = "b_next"; label = "GENERAR MODELO 3D"; width = 22; fixed_width = true; is_default = true; }
  : button { key = "cancel"; label = "Cancelar";          width = 12; fixed_width = true; is_cancel = true; }
}

// ============================================================================
//  PANEL PRINCIPAL
// ============================================================================
p3d_main : dialog {
  label = "PORTICO3D v2.0  -  Generador parametrico de porticos de acero en 3D";

  : image {
    key = "banner";
    width = 100;
    height = 3.2;
    fixed_height = true;
    color = 250;
  }
  : row {
    : text { key = "t_tit"; label = "DISENO DE PORTICOS DE ACERO 3D EN AUTOCAD  |  AutoLISP + DCL"; }
    : text { key = "t_ver"; label = "Programacion Aplicada - Unidad II"; alignment = right; }
  }

  : row {
    // ------------------------------------------------ columna de navegacion
    : column {
      width = 46;
      fixed_width = true;
      : boxed_column {
        label = " MODULOS DE ENTRADA ";
        : row {
          : p3d_chip { key = "st1"; }
          : p3d_nav  { key = "b_m1"; label = "1.  Proyecto y Materiales   >"; }
        }
        : row {
          : p3d_chip { key = "st2"; }
          : p3d_nav  { key = "b_m2"; label = "2.  Geometria espacial       >"; }
        }
        : row {
          : p3d_chip { key = "st3"; }
          : p3d_nav  { key = "b_m3"; label = "3.  Cargas y Criterios       >"; }
        }
        : text { key = "t_ley"; label = "Indicador:  verde = validado   rojo = revisar"; }
      }
      : boxed_column {
        label = " RESUMEN DEL MODELO ";
        : list_box {
          key = "resumen";
          height = 15;
          width = 44;
          tabs = "21";
          fixed_width = true;
        }
      }
    }
    // ------------------------------------------------ columna de vista previa
    : column {
      : boxed_column {
        label = " VISTA PREVIA ISOMETRICA (modelo alambrico) ";
        : image {
          key = "prev";
          width = 54;
          height = 22;
          fixed_width = true;
          fixed_height = true;
          color = 250;
        }
        : text { key = "t_prev"; label = ""; }
        : text { key = "t_col";  label = "Cian: pilares   Amarillo: vigas   Gris: correas   Rojo: arriostres"; }
      }
    }
  }

  : boxed_row {
    label = " ACCIONES ";
    : button { key = "accept"; label = "GENERAR MODELO 3D";  width = 24; fixed_width = true; is_default = true; }
    : button { key = "b_save"; label = "Guardar config...";  width = 18; fixed_width = true; }
    : button { key = "b_load"; label = "Cargar config...";   width = 18; fixed_width = true; }
    : button { key = "b_help"; label = "Ayuda";              width = 10; fixed_width = true; }
    : button { key = "cancel"; label = "Cancelar";           width = 12; fixed_width = true; is_cancel = true; }
  }
  errtile;
}

// ============================================================================
//  MODULO 1 : PROYECTO Y MATERIALES
// ============================================================================
p3d_proy : dialog {
  label = "PORTICO3D  -  Modulo 1 de 3 :  PROYECTO Y MATERIALES";
  p3d_header;

  : row {
    : column {
      : boxed_column {
        label = " DATOS GENERALES ";
        : edit_box { key = "nombre"; label = "Nombre del proyecto:"; edit_width = 24; edit_limit = 40; }
        : edit_box { key = "autor";  label = "Proyectista:";         edit_width = 24; edit_limit = 40; }
        : p3d_pl   { key = "tipo";   label = "Tipologia estructural:"; }
        : p3d_pl   { key = "norma";  label = "Normativa de diseno:"; }
        : p3d_pl   { key = "unid";   label = "Unidad de dibujo:"; }
      }
      : boxed_column {
        label = " MATERIAL ";
        : p3d_pl { key = "acero"; label = "Grado del acero:"; }
        : text   { key = "t_acero"; label = ""; }
        : text   { key = "t_E"; label = "E = 200 000 MPa    G = 77 200 MPa    gamma = 78.5 kN/m3"; }
      }
      : boxed_column {
        label = " SECCION DEL PILAR (escala real) ";
        : image {
          key = "secc";
          width = 46;
          height = 9;
          fixed_width = true;
          fixed_height = true;
          color = 250;
        }
      }
    }
    : column {
      : boxed_column {
        label = " PERFILES ESTRUCTURALES ";
        : p3d_pls { key = "pilar";   label = "Pilar / columna:"; }
        : p3d_pls { key = "viga";    label = "Viga principal (dintel):"; }
        : p3d_pls { key = "amarre";  label = "Viga de amarre / secundaria:"; }
        : p3d_pls { key = "correa";  label = "Correa / vigueta:"; }
        : p3d_pls { key = "diag";    label = "Arriostre diagonal:"; }
        : p3d_pls { key = "tensor";  label = "Tensor / templador:"; }
        : p3d_pls { key = "hastial"; label = "Columna de hastial:"; }
        spacer;
        : text { key = "t_perf1"; label = ""; }
        : text { key = "t_perf2"; label = ""; }
        : text { key = "t_perf3"; label = ""; }
      }
    }
  }
  p3d_navbar;
  errtile;
}

// ============================================================================
//  MODULO 2 : GEOMETRIA ESPACIAL
// ============================================================================
p3d_geom : dialog {
  label = "PORTICO3D  -  Modulo 2 de 3 :  GEOMETRIA ESPACIAL (X - Y - Z)";
  p3d_header;

  : row {
    : column {
      : boxed_column {
        label = " PLANTA  (ejes X - Y) ";
        : p3d_eb { key = "luces"; label = "Luces en X (m)  ej. 18  o  2*12:"; edit_width = 11; }
        : p3d_eb { key = "npor";  label = "Numero de porticos (ejes en Y):"; }
        : p3d_eb { key = "sep";   label = "Separacion entre porticos (m):"; }
        : p3d_eb { key = "vanosy"; label = "Vanos en Y - edificio (m):"; edit_width = 11; }
      }
      : boxed_column {
        label = " ELEVACION  (eje Z) ";
        : p3d_eb { key = "h";     label = "Altura de pilar / 1er nivel (m):"; }
        : p3d_eb { key = "pend";  label = "Pendiente de cubierta (%):"; }
        : p3d_eb { key = "alero"; label = "Alero volado (m):"; }
        : p3d_eb { key = "npis";  label = "Numero de niveles - edificio:"; }
        : p3d_eb { key = "hpis";  label = "Altura de entrepiso (m):"; }
      }
    }
    : column {
      : boxed_column {
        label = " ELEMENTOS SECUNDARIOS ";
        : p3d_eb  { key = "sepc";  label = "Separacion max. de correas (m):"; }
        : p3d_pls { key = "ntens"; label = "Tensores por vano:"; edit_width = 18; }
        : toggle  { key = "cumb";   label = "Viga de cumbrera longitudinal"; }
        : toggle  { key = "amar";   label = "Vigas de amarre en cabeza de pilares"; }
        : toggle  { key = "hast";   label = "Columnas de hastial en fachadas"; }
        : p3d_eb  { key = "sh";    label = "Separacion max. de hastiales (m):"; }
      }
      : boxed_column {
        label = " DETALLES CONSTRUCTIVOS ";
        : toggle  { key = "placa"; label = "Placas base con pernos de anclaje"; }
        : toggle  { key = "ped";   label = "Pedestales de concreto"; }
        : p3d_pls { key = "perno"; label = "Diametro de pernos:"; edit_width = 9; }
        : p3d_eb  { key = "hped";  label = "Altura del pedestal (m):"; }
      }
    }
    : column {
      : boxed_column {
        label = " VISTA PREVIA EN VIVO ";
        : image {
          key = "prevg";
          width = 42;
          height = 17;
          fixed_width = true;
          fixed_height = true;
          color = 250;
        }
        : text { key = "t_dim1"; label = ""; width = 40; }
        : text { key = "t_dim2"; label = ""; width = 40; }
        : text { key = "t_dim3"; label = ""; width = 40; }
      }
    }
  }
  p3d_navbar;
  errtile;
}

// ============================================================================
//  MODULO 3 : CARGAS Y CRITERIOS
// ============================================================================
p3d_carg : dialog {
  label = "PORTICO3D  -  Modulo 3 de 3 :  CARGAS, APOYOS Y CRITERIOS DE DISENO";
  p3d_header;

  : row {
    : column {
      : boxed_column {
        label = " CONDICION DE APOYO Y GRADOS DE LIBERTAD ";
        : row {
          : column {
            : radio_column {
              key = "apoyo";
              : radio_button { key = "ap_emp"; label = "Empotrada (base rigida)"; }
              : radio_button { key = "ap_art"; label = "Articulada (base rotulada)"; }
            }
          }
          : image {
            key = "gdl";
            width = 14;
            height = 5;
            fixed_width = true;
            fixed_height = true;
            color = 250;
          }
        }
        : text { key = "t_gdl1"; label = ""; }
        : text { key = "t_gdl2"; label = ""; }
        : text { key = "t_gdl3"; label = ""; }
      }
      : boxed_column {
        label = " CARGAS  (E.020 - E.030 - viento) ";
        : p3d_eb  { key = "cm";     label = "Carga permanente de techo (kN/m2):"; }
        : p3d_eb  { key = "cv";     label = "Carga viva de techo / piso (kN/m2):"; }
        : p3d_eb  { key = "viento"; label = "Presion de viento (kN/m2):"; }
        : p3d_pls { key = "zona";   label = "Zona sismica (E.030):"; edit_width = 18; }
        : p3d_pls { key = "suelo";  label = "Perfil de suelo:"; edit_width = 18; }
        : p3d_pls { key = "uso";    label = "Categoria de uso:"; edit_width = 18; }
        : p3d_pls { key = "sist";   label = "Sistema:"; edit_width = 27; }
        : text    { key = "t_sis";  label = ""; }
      }
    }
    : column {
      : boxed_column {
        label = " CRITERIOS DE DISENO  (E.090 - AISC 360-22) ";
        : p3d_pls { key = "arr";     label = "Crujias arriostradas:"; edit_width = 18; }
        : p3d_pls { key = "arrtipo"; label = "Tipo de arriostre:";    edit_width = 18; }
        : p3d_eb  { key = "lb";      label = "Arriostre lateral Lb (m):"; }
        : p3d_eb  { key = "k";       label = "Factor K en el plano (pilares):"; }
        : p3d_pls { key = "flecha";  label = "Limite de flecha de vigas:"; edit_width = 18; }
      }
      : boxed_column {
        label = " OPCIONES DE SALIDA ";
        : toggle { key = "auto";   label = "Aceptar sugerencias de perfil (autodimensionar)"; }
        : toggle { key = "color";  label = "Colorear barras por relacion de utilizacion"; }
        : toggle { key = "cotas";  label = "Ejes, cotas, rotulos y cuadro de metrado"; }
        : toggle { key = "analit"; label = "Modelo analitico (lineas de eje y nudos)"; }
        : toggle { key = "rep";    label = "Reporte CSV y memoria de calculo TXT"; }
        : toggle { key = "iso";    label = "Vista isometrica y estilo realista al terminar"; }
      }
      : boxed_column {
        label = " COMBINACIONES LRFD APLICADAS ";
        : text { key = "t_c1"; label = "1.4D     |  1.2D + 1.6L     |  1.2D + 1.0W + 0.5L"; }
        : text { key = "t_c2"; label = "0.9D + 1.0W   |  1.2D + 1.0E + 0.5L   |  0.9D + 1.0E"; }
      }
    }
  }
  p3d_navbar_fin;
  errtile;
}

// ============================================================================
//  AYUDA
// ============================================================================
p3d_help : dialog {
  label = "PORTICO3D  -  Ayuda rapida";
  : image { key = "banner"; width = 80; height = 2.4; fixed_height = true; color = 250; }
  : list_box { key = "ayuda"; width = 80; height = 22; }
  ok_only;
}
