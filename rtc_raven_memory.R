# =============================================================================
# The raven remembered
# From the flow of percepts to the resonating self: a simulation in R with a 3D film
#
# Edward F. Hillenaar (2026). Second companion film to the thesis
# "The Resonating Self: A Vibrational-Temporal Ontology of Consciousness".
# Follows rtc_raven_mindspace.R (The Flight of the Raven), whose equations,
# raven and manner of drawing it takes over.
#
# What it does
#   PERCEPTS    A network of coupled rhythms is drawn along by a field in which
#               the flight of a raven is enfolded. Percepts form, are held and are
#               let go, as in the first film.
#   MEMORY      Each percept that is let go leaves a READINESS: the relations of
#               phase that were held are taken up again more easily. No picture and
#               no experience is kept. The readinesses together are drawn as
#               Bergson's inverted cone.
#   THE WORD    Later the field is silent and one word is heard. It takes hold of
#               the readiness that was left when the word was heard before. The
#               flight forms anew, percept after percept, from INNER resonance.
#               In someone with another history the same word evokes another flight.
#   SLEEP       Dreamless: inner resonance stays below the threshold.
#               Dreaming: percepts form without a scene and without a word.
#   THE SELF    The first flight is seen again, now with a past. Life goes on and
#               the cone widens as a whole.
#
# How to use
#   Keep the folder raven_viewer next to this script. In RStudio: Source.
#   Computing takes a few minutes. The film opens in your browser as
#   rtc_raven_memory.html: play, drag to rotate, scroll to zoom, NL/EN.
#   Requirements: R (>= 4.1) and the package jsonlite.
#
# The equations (time in units of 1/gamma; the first two lines are those of film 1)
#   d theta_i = w_i + e A_g (1-a) sin(xi_s - theta_i)                  outer
#               + Kc k (1-a)(1+b q^2) q sin(psi + xi_g - theta_i)      common pattern
#               + e (1-a) |H_g| sin(arg H_g - theta_i) + noise         inner (new)
#   d a       = q^2 (1-a)/T1 - a/T2
#   H_g       = u SUM_m p_m c_m/|c_m| S_mg                             answer of the past
#   p_m       = (|c_m|(1-f_m))^nu / (kappa + SUM_n (|c_n|(1-f_n))^nu)
#   c_m       = w1 <S_m,Z> + w2 L_m <S_(m-1),P> + w3 W <S_m,Z>_word
#   k         = k0 + g C,   d C = ((1-(1-A)(1-M)) - C)/T_C,   M = mean |H_g|
#   d xi_g    = eta |Z_g| sin-like pull towards what the area does (film 1)
#               + eta2 (1-a) (outer pull + H_g), component across xi_g
#   S_m  relations of phase held in turn m;  P  the last turn, fading with T_P;
#   L_m  how fresh the preceding turn still was when m formed;  f_m  tiredness
#   of a readiness that has just been used;  u  how far attention to the present
#   lets the past answer.
#
# Assumptions, open to revision
#   1. In the computation a readiness is written down as a list of phase
#      relations, one per turn. This is a way of calculating (a dense associative
#      memory, Krotov & Hopfield 2016). The theory speaks of altered couplings.
#   2. A turn leaves its readiness when it ends. Here the values used for
#      counting turns do enter into the dynamics, unlike in the first film.
#   3. Waking, dreamless sleep and dreaming are SET (section 3), not explained.
#   4. The word is a pattern of phases in 48 of the areas and has no meaning of
#      its own. What it evokes depends on what went together with it.
#
# What is not claimed
#   No parameter was estimated from data. The model has no neural, behavioural or
#   clinical input and is not evidence that memory works like this. That a turn IS
#   an experience is the identity thesis, which no simulation can show. The cone is
#   Bergson's figure and a depiction for the reader; nobody looks at it from within.
#   "Creative evolution" is taken here in the sense of the first chapter of
#   Bergson's book, the person who goes on creating himself. The film says nothing
#   about the evolution of life.
# =============================================================================

LANG         <- "en"     # language in which the film starts: "en" or "nl"
RUN_CONTROLS <- FALSE    # TRUE: also run the control conditions (section 8)
OUT          <- "rtc_raven_memory.html"

# -----------------------------------------------------------------------------
# 1. Parameters (illustrative, chosen by hand, not estimated from data)
# -----------------------------------------------------------------------------
P <- list(
  seed = 42,
  unit_ms = 4,       # calibration: clock ms per unit 1/gamma, as in film 1
  dt = 0.05,         # ordinal step of the computation, in units of 1/gamma
  gamma = 1,         # diversity of the rhythms; Kc = 2 * gamma
  k0 = 0.70,         # coupling without field and without answer from the past
  g = 1.30, T_C = 5, # what an encounter or an answer adds, and how fast
  e = 0.45,          # strength of the outer and of the inner pull
  b = 8,             # self-support; needed for release
  T1 = 4, T2 = 45,   # exhaustion and recovery
  noise = 0.02,
  eta = 4, eta2 = 1.5,
  nu = 6, kappa = 0.02,                 # selectivity of the answer
  w1 = 0.4, w2 = 1.6, w3 = 1.2,         # likeness, succession, the word
  T_P = 40,          # how long the last percept stays effective
  f_on = 20, f_off = 400,               # tiring and recovery of a readiness
  memory = TRUE, fatigue = TRUE,        # switches for the control conditions
  fps = 100)         # stored states per clock second

# areas: 84 for the bird (as in film 1), 48 for sound, 96 for the occasion
coord <- c(rep(0,6), rep(1:3,each=6), rep(4:33,each=2))
N_WORD <- 48; N_OCC <- 96; A_N <- 84+N_WORD+N_OCC
n_osc <- c(rep(40,84), rep(24,N_WORD+N_OCC))
SRC <- 85:A_N; WORD <- 1:N_WORD                # sound and occasion; the word within them

# -----------------------------------------------------------------------------
# 2. The scenes: eight flights, each with its own occasion and its own sounds
# -----------------------------------------------------------------------------
cr <- function(a,b) c(a[2]*b[3]-a[3]*b[2], a[3]*b[1]-a[1]*b[3], a[1]*b[2]-a[2]*b[1])
nz <- function(a) a/sqrt(sum(a^2)+1e-12)
#      path: radius, turn, start, height, climb;  wings: beats/s, amplitude, dihedral, half-closed
SC <- rbind(
  A = c(4.2, 1.9, 0.3, 1.6,  0.5,   1.1, 0.16, 0.16, 0.00),   # circling on spread wings
  B = c(5.5, 1.5, 2.2, 0.8,  0.6,   3.2, 1.00, 0.05, 0.05),   # rowing flight
  C = c(4.6,-1.8, 4.0, 4.2, -3.6,   2.4, 0.10,-0.10, 0.62),   # a stoop on half-closed wings
  D = c(3.2, 2.2, 5.2, 1.0,  2.2,   3.4, 1.10, 0.18, 0.00),   # climbing
  E = c(5.0,-1.6, 1.0, 2.0, -0.5,   2.8, 0.70, 0.08, 0.10),
  F = c(3.8, 2.0, 3.1, 1.2,  0.9,   3.2, 0.95, 0.10, 0.05),
  G = c(5.2,-1.5, 5.8, 2.6, -1.4,   1.6, 0.30, 0.12, 0.25),
  H = c(4.4, 1.8, 4.4, 1.4,  0.8,   3.0, 0.85, 0.06, 0.05))
LEN <- 0.95                                                   # clock seconds per scene
bird <- function(s, u) {        # scene s, u clock seconds after it began -> 33 numbers
  z <- SC[s,]; w <- u/LEN
  pos <- function(w) { an <- z[3]+z[2]*w; c(z[1]*cos(an), z[4]+z[5]*w+.25*sin(3*w), z[1]*sin(an)) }
  p <- pos(w); fw <- nz(pos(w+1e-3)-pos(w-1e-3)); bank <- .55*sign(z[2])*min(1,4/z[1])
  rt <- nz(cr(fw,c(0,1,0))); up <- cr(rt,fw); rt2 <- cos(bank)*rt-sin(bank)*up; up2 <- cr(rt2,fw)
  ph <- 2*pi*z[6]*u; a <- z[7]
  a1 <- z[8]+.62*a*sin(ph); a2 <- a1+.42*a*sin(ph-.9)-.3*z[9]; a3 <- a2+.38*a*sin(ph-1.5)-.2*z[9]
  fold <- .22*a*max(0,cos(ph)) + z[9]
  st <- function(sd,ang,sw) c(sw, sin(ang)*sqrt(1-sw^2), sd*cos(ang)*sqrt(1-sw^2))
  wing <- function(sd) rbind(st(sd,a1,.22+.3*fold), st(sd,a2,max(-.9,.05-.7*fold)), st(sd,a3,max(-.93,-.42-.6*fold)))
  loc <- rbind(c(1,.04,0), c(-1,-.03,0), c(0,0,-1), wing(-1), c(0,0,1), wing(1))
  c(p, as.vector(t(loc[,1,drop=FALSE]%*%t(fw)+loc[,2,drop=FALSE]%*%t(up2)+loc[,3,drop=FALSE]%*%t(rt2))))
}
scale_c <- c(rep(7.5,3), rep(1.1,30)); code <- function(x) 1.25*x/scale_c
make_world <- function(P) { set.seed(1000+P$seed); m <- length(SRC); k <- nrow(SC)
  list(a0=matrix(runif(m*k,-pi,pi),m), v=matrix(rnorm(m*k,0,.9),m), word=runif(N_WORD,-pi,pi)) }

# -----------------------------------------------------------------------------
# 3. A stretch of life (clock seconds). This is set, not computed.
# named: the scene during which the word was heard. That is the only difference
# between the two persons in the film.
# -----------------------------------------------------------------------------
life <- function(named="A") {
  ev <- data.frame(scene=c("A","B","C","D","A","E","F","G","H"),
                   on=c(.30,1.45,2.60,3.75, 9.35,10.50,11.65,12.80,13.95))
  o <- ev$on[match(named,ev$scene)]
  list(ev=ev, T_end=15.3, recall=c(5.00,6.20), deep=c(6.35,7.05), dream=c(7.05,9.05), word=rbind(c(o+.09,o+.30), c(5.00,5.12))) }
state_at <- function(L, t, P) {
  s <- plogis; i <- which(t>=L$ev$on-.05 & t<=L$ev$on+LEN+.05); i <- if (length(i)) i[1] else 0
  f <- if (i) s((t-L$ev$on[i])/.008)*s((L$ev$on[i]+LEN-t)/.008) else 0
  w <- max(s((t-L$word[,1])/.004)*s((L$word[,2]-t)/.004)); win <- function(a) s((t-a[1])/.02)*s((a[2]-t)/.02)
  rc <- win(L$recall); dp <- win(L$deep); dr <- win(L$dream)
  # att: attention to the present (Bergson's "attention to life"): 1 waking, 0 dreaming
  list(i=i, field=f, word=w, att=1-.55*rc-dr-dp, u=if (dp>dr && dp>.02) .15+.25*dp else .15+.85*max(rc,dr),
       k0=P$k0-.30*dp+.35*dr, damp=1-.85*dp, noise=P$noise+.10*dr, kappa=if (t<L$deep[1]-.02 || t>L$dream[2]+.15) P$kappa else if (t<L$deep[2]) 2e-9 else 1e-7) }

# -----------------------------------------------------------------------------
# 4. The network with a past
# -----------------------------------------------------------------------------
simulate <- function(P, L=life(), T_end=L$T_end) {
  W <- make_world(P); set.seed(P$seed); A <- A_N; n <- n_osc; g <- rep(1:A,n); N <- length(g); B <- 84
  i1 <- 1:(B*n[1]); i2 <- (B*n[1]+1):N; first <- cumsum(c(1,n))[1:A]; ns <- length(SRC)
  om <- unlist(lapply(1:A, function(i) sample(P$gamma*tan(pi*((1:n[i]-.5)/n[i]-.5))))); om <- pmax(-25,pmin(25,om))
  th <- runif(N,-pi,pi); xi <- runif(A,-1,1); a <- 0; C <- 0; M <- 0; q <- 0
  steps <- round(T_end*1000/P$unit_ms/P$dt); every <- 1000/P$fps/P$unit_ms/P$dt
  fr <- unique(round(seq(1,steps,by=every))); isf <- logical(steps); isf[fr] <- TRUE; nf <- length(fr); MX <- 400
  S <- matrix(0i,MX,A); Sc <- matrix(0i,MX,ns); lnk <- tired <- numeric(MX); lo <- complex(MX); nt <- 0; pt <- 0; amp <- 0
  Z <- matrix(0i,nf,A); osc <- matrix(0,nf,A*3); act <- matrix(0,nf,MX); sel <- as.vector(t(outer(first,c(1,8,15),"+")))
  o <- list(t=fr*P$dt*P$unit_ms/1000); for (v in c("q","M","field","word","att")) o[[v]] <- numeric(nf); XS <- matrix(0,nf,33)
  Kc <- 2*P$gamma; hr <- hi <- numeric(A); j <- 0; xs <- mask <- numeric(A); up <- FALSE; ar_ <- ai_ <- numeric(A); on <- off <- c(); p <- numeric(0)
  zr <- zi <- numeric(A)
  for (i in 1:steps) {
    t <- i*P$dt*P$unit_ms/1000
    if (i%%4==1) {                                    # what changes slowly is updated every fourth step
      st <- state_at(L,t,P)
      if (st$i>0) { sc <- match(L$ev$scene[st$i],rownames(SC)); u <- t-L$ev$on[st$i]
        xs <- c(c(0,code(bird(sc,min(max(u,0),LEN))))[coord+1], W$a0[,sc]+W$v[,sc]*u/.1) }
      if (st$word>.01) xs[84+WORD] <- W$word
      mask[] <- st$field; mask[84+WORD] <- max(st$field,st$word); sq <- sqrt(2*st$noise*P$dt)
      hr[] <- 0; hi[] <- 0; M <- 0
      if (nt>0 && P$memory) {                         # the answer of the past
        m <- 1:nt; z <- complex(real=zr[SRC],imaginary=zi[SRC]); fresh <- amp*exp(-(t-pt)*1000/P$unit_ms/P$T_P)
        cm <- P$w1*as.vector(Sc[m,,drop=FALSE]%*%z)/ns + P$w2*lnk[m]*fresh*lo[m]
        if (st$word*(1-st$field)>.01) cm <- cm + P$w3*st$word*(1-st$field)*as.vector(Sc[m,WORD,drop=FALSE]%*%z[WORD])/N_WORD
        r <- Mod(cm)+1e-12; p <- (r*(1-tired[m]))^P$nu; p <- p/(sum(p)+st$kappa)
        if (P$fatigue) tired[m] <- tired[m]+4*P$dt*(p*q^2*(1-tired[m])/P$f_on-tired[m]/P$f_off)
        use <- which(p>.003); p <- p*st$u
        if (length(use)) { H <- as.vector((p[use]*cm[use]/r[use])%*%S[use,,drop=FALSE]); hr <- Re(H); hi <- Im(H); M <- mean(Mod(H)) } } }
    cs <- cos(th); sn <- sin(th)
    zr <- c(.colMeans(cs[i1],n[1],B), .colMeans(cs[i2],n[A],A-B)); zi <- c(.colMeans(sn[i1],n[1],B), .colMeans(sn[i2],n[A],A-B))
    c1 <- cos(xi); s1 <- sin(xi); ar <- zr*c1+zi*s1; ai <- zi*c1-zr*s1
    mr <- mean(ar); mi <- mean(ai); q <- sqrt(mr^2+mi^2); psi <- atan2(mi,mr)
    k <- st$k0+P$g*C*st$damp; C <- C+P$dt*(1-(1-st$field)*(1-M)-C)/P$T_C
    inner <- Kc*k*(1-a)*(1+P$b*q^2)*q; ep <- P$e*(1-a); cx <- cos(psi+xi); sx <- sin(psi+xi)
    pr <- mask*cos(xs)+hr; pi_ <- mask*sin(xs)+hi     # outer and inner pull together
    Fr <- (inner*cx+ep*pr)[g]; Fi <- (inner*sx+ep*pi_)[g]
    th <- th+P$dt*(om+Fi*cs-Fr*sn)+sq*rnorm(N)
    d <- atan2(ai*cos(psi)-ar*sin(psi), ar*cos(psi)+ai*sin(psi))
    xi <- xi+P$dt*(P$eta*sqrt(zr^2+zi^2)*d + P$eta2*(1-a)*(cx*pi_-sx*pr))
    a <- a+P$dt*(q^2*(1-a)/P$T1-a/P$T2)
    if (q>.5) { ar_ <- ar_+zr*q; ai_ <- ai_+zi*q }
    if (!up && q>.75) { up <- TRUE; t_on <- t } else if (up && q<.35) {      # a turn ends and leaves its readiness
      up <- FALSE; nt <- nt+1; on <- c(on,t_on); off <- c(off,t); s <- complex(real=ar_,imaginary=ai_); s <- s/(Mod(s)+1e-9)
      S[nt,] <- s; Sc[nt,] <- Conj(s[SRC]); lnk[nt] <- min(1,amp*exp(-(t_on-pt)*1000/P$unit_ms/P$T_P)/.6); tired[nt] <- if (P$fatigue) 1 else 0
      amp <- 1; pt <- t; ar_[] <- 0; ai_[] <- 0; lo[] <- 0i; if (nt>1) lo[2:nt] <- as.vector(Sc[1:(nt-1),,drop=FALSE]%*%s[SRC])/ns }
    if (isf[i]) { j <- j+1; Z[j,] <- complex(real=zr,imaginary=zi); osc[j,] <- th[sel]; XS[j,] <- xs[match(1:33,coord)]
      o$q[j] <- q; o$M[j] <- M; o$field[j] <- st$field; o$word[j] <- st$word; o$att[j] <- st$att; if (length(p)) act[j,seq_along(p)] <- p }
  }
  c(o, list(on=on, off=off, S=S[seq_len(nt),,drop=FALSE], act=act[,seq_len(max(1,nt)),drop=FALSE], Z=Z, osc=osc, xi_s=XS, W=W, L=L))
}

# -----------------------------------------------------------------------------
# 5. Reading: posture from phase relations, and which scene a percept is like
# -----------------------------------------------------------------------------
decode <- function(Z) { u <- Z[,1:84,drop=FALSE]; ref <- rowMeans(u[,coord==0,drop=FALSE]); ref <- ref/(Mod(ref)+1e-12)
  f <- matrix(sapply(1:33, function(k) Arg(rowMeans(u[,coord==k,drop=FALSE])*Conj(ref))),ncol=33); t(t(f)*scale_c/1.25) }
# likeness of every percept to every moment of every scene (used for reporting only)
likeness <- function(s) { z <- seq(0,LEN,.01); out <- NULL
  G <- do.call(rbind, lapply(1:nrow(SC), function(k) cbind(k,z))); R <- exp(-1i*(s$W$a0[,G[,1]]+s$W$v[,G[,1]]*rep(G[,2],each=length(SRC))/.1))
  m <- Mod(s$S[,SRC,drop=FALSE]%*%R)/length(SRC); b <- max.col(m)
  data.frame(on=s$on, ms=round(1000*(s$off-s$on)), scene=rownames(SC)[G[b,1]], at=G[b,2], r=round(m[cbind(seq_along(b),b)],2)) }
# how alike the whole of the readinesses is after n and after k percepts
self_likeness <- function(s, n, k) { G <- Mod(s$S%*%Conj(t(s$S)))^2; f <- function(a,b) sum(G[1:a,1:b]); f(n,k)/sqrt(f(n,n)*f(k,k)) }

# -----------------------------------------------------------------------------
# 6. The skeleton: directions come from the phases, bone lengths are fixed (film 1)
# -----------------------------------------------------------------------------
articulate <- function(x) { nz <- function(v) v/sqrt(sum(v^2)+1e-12); d <- matrix(x,3); o <- d
  f <- nz(nz(d[,2])-nz(d[,3])); o[,2] <- .66*f; o[,3] <- -.72*f
  r <- d[,8]-d[,4]; r <- nz(r-sum(r*f)*f); u <- c(r[2]*f[3]-r[3]*f[2], r[3]*f[1]-r[1]*f[3], r[1]*f[2]-r[2]*f[1])
  L <- c(.34,.40,.62)
  for (w in list(c(4,-1),c(8,1))) { b <- w[1]; o[,b] <- .10*f+.04*u+.09*w[2]*r
    for(i in 1:3) o[,b+i] <- o[,b+i-1]+L[i]*nz(d[,b+i]) }
  as.vector(o) }

# -----------------------------------------------------------------------------
# 7. Export: data and viewer in one HTML file
# The film shows person 1 up to the word, then person 2 at the word, then person 1.
# -----------------------------------------------------------------------------
SHOWN <- c(1:84, 84+seq(1,N_WORD,2), 84+N_WORD+seq(1,N_OCC,4))      # areas drawn in the connectome
export_film <- function(s1, s2, file, lang="en") {
  b64 <- function(x) gsub("\n","",jsonlite::base64_enc(x)); u8 <- function(m) b64(as.raw(as.vector(t(m))))
  ang8 <- function(m) u8(floor((m/(2*pi))%%1*255.999)); L <- s1$L; cut <- c(L$recall[1]-.15, L$recall[2])
  seg <- list(list(s1,1,0,cut[2]), list(s2,2,cut[1],cut[2]), list(s1,1,cut[2],L$T_end)); shift <- 0
  F <- list(); PC <- list()
  for (g in seg) { s <- g[[1]]; f <- which(s$t>g[[3]] & s$t<=g[[4]]); k <- which(s$on>g[[3]] & s$off<=g[[4]]); d <- shift-g[[3]]; li <- likeness(s)
    X <- t(apply(decode(s$Z[f,]),1,articulate)); PO <- t(apply(decode(s$S[k,]),1,articulate)); ref <- rowMeans(s$Z[f,which(coord==0)])
    F[[length(F)+1]] <- list(td=s$t[f]+d,t=s$t[f],who=rep(g[[2]],length(f)),q=s$q[f],M=s$M[f],field=s$field[f],word=s$word[f],att=s$att[f],
      X=X, lock=Mod(s$Z[f,SHOWN]), phi=Arg(s$Z[f,SHOWN]*Conj(ref)), osc=s$osc[f,as.vector(t(outer((SHOWN-1)*3,1:3,"+")))], fld=s$xi_s[f,], act=s$act[f,])
    PC[[length(PC)+1]] <- data.frame(who=g[[2]],n=k,on=s$on[k]+d,off=s$off[k]+d,scene=li$scene[k],r=li$r[k],I(PO)); shift <- shift+g[[4]]-g[[3]] }
  cat_ <- function(n) unlist(lapply(F,`[[`,n)); rb <- function(n) do.call(rbind,lapply(F,`[[`,n)); mx <- max(sapply(F,function(f) ncol(f$act)))
  act <- do.call(rbind,lapply(F,function(f) cbind(f$act,matrix(0,nrow(f$act),mx-ncol(f$act))))); p <- do.call(rbind,PC); PO <- unclass(p$PO)
  tr <- function(s) data.frame(born=round(s$off,3),scene=likeness(s)$scene); i16 <- function(m) b64(writeBin(as.integer(pmax(-32000,pmin(32000,round(as.vector(t(m))*1000)))),raw(),size=2))
  nA <- sum(s1$off<L$ev$on[2]); nn <- nrow(s1$S)
  d <- list(td=round(cat_("td"),4),t=round(cat_("t"),4),who=cat_("who"),q=round(cat_("q"),3),M=round(cat_("M"),3),field=round(cat_("field"),3),word=round(cat_("word"),2),att=round(cat_("att"),3),
    coord=c(coord,rep(34,24),rep(35,24)),mx=mx,cut=c(cut,L$T_end),events=L[c("recall","deep","dream","word")],ev=L$ev,len=LEN,
    percepts=data.frame(who=p$who,n=p$n,on=round(p$on,4),off=round(p$off,4),scene=p$scene,r=p$r),percept_pose=i16(PO),tr1=tr(s1),tr2=tr(s2),
    self=c(step=round(self_likeness(s1,nn,nn-1),4),far=round(self_likeness(s1,nn,nA),2)),
    pose=i16(rb("X")),lock=u8(floor(pmin(rb("lock"),1)*255)),phi=ang8(rb("phi")),osc=ang8(rb("osc")),fld=ang8(rb("fld")),act=u8(floor(pmin(act,1)*255)),lang=lang)
  rd <- function(f) readChar(f <- file.path(HERE,f),file.info(f)$size,useBytes=TRUE)
  h <- rd("raven_viewer/template.html"); put <- function(h,k,v) { x <- strsplit(h,k,fixed=TRUE,useBytes=TRUE)[[1]]; paste0(x[1],v,x[2]) }
  d$self <- as.list(d$self)
  h <- put(h,"/*RTC_DATA*/",jsonlite::toJSON(d,auto_unbox=TRUE,digits=6)); h <- put(h,"/*RTC_VIEWER*/",rd("raven_viewer/viewer.min.js")); writeLines(h,file,useBytes=TRUE) }

# -----------------------------------------------------------------------------
# 8. Summary and control conditions
# -----------------------------------------------------------------------------
summarise <- function(s, name) { l <- likeness(s); L <- s$L; inw <- function(a,b) l[l$on>=a & l$on<b,]
  sc <- function(x) if (nrow(x)) paste0(ifelse(x$r<.5,"?",x$scene),collapse="") else "-"
  a1 <- inw(L$ev$on[1]-.02,L$ev$on[1]+LEN+.1); a2 <- inw(L$ev$on[5]-.02,L$ev$on[5]+LEN+.1)
  data.frame(condition=name, first_seeing=nrow(a1), word_evokes=sc(inw(L$recall[1],L$recall[2]+.1)), dreamless=nrow(inw(L$deep[1]+.01,L$deep[2])),
             dream=sc(inw(L$deep[2],L$dream[2]+.1)), seen_again=nrow(a2)) }
control_runs <- function(P) { v <- function(...) { Q <- P; x <- list(...); Q[names(x)] <- x; Q }; Te <- 10.45
  rbind(summarise(simulate(P,life("A"),Te),"word heard during A"), summarise(simulate(P,life("C"),Te),"word heard during C"),
        summarise(simulate(v(memory=FALSE),life("A"),Te),"no past"), summarise(simulate(v(fatigue=FALSE),life("A"),Te),"readiness does not tire"),
        summarise(simulate(v(seed=1),life("A"),Te),"seed 1"), summarise(simulate(v(seed=2),life("A"),Te),"seed 2")) }

# -----------------------------------------------------------------------------
# 9. Run
# -----------------------------------------------------------------------------
HERE <- local({ f <- NULL
  for (i in seq_len(sys.nframe())) if (!is.null(sys.frame(i)$ofile)) f <- sys.frame(i)$ofile
  a <- sub("^--file=", "", grep("^--file=", commandArgs(FALSE), value = TRUE))
  if (is.null(f) && length(a)) f <- a[1]
  if (is.null(f)) getwd() else dirname(normalizePath(f)) })
if (!requireNamespace("jsonlite", quietly = TRUE)) stop("Run install.packages('jsonlite') first.")
if (!file.exists(file.path(HERE, "raven_viewer", "template.html")))
  stop("Folder 'raven_viewer' not found next to the script. Looked in: ", HERE)
cat("Person 1: a stretch of life (a few minutes)...\n"); person1 <- simulate(P, life("A"))
cat("Person 2: the same scenes, the word at another moment...\n"); person2 <- simulate(P, life("C"), T_end=6.3)
print(summarise(person1, "person 1"), row.names = FALSE); print(summarise(person2, "person 2")[,1:3], row.names = FALSE)
if (RUN_CONTROLS) { cat("Control conditions (about ten minutes)...\n"); print(control_runs(P), row.names = FALSE) }
export_film(person1, person2, file.path(HERE, OUT), LANG)
cat("Film written:", file.path(HERE, OUT), "\n")
if (interactive()) browseURL(file.path(HERE, OUT))
