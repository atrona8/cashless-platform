<#--
  Gabarit du theme Keycloak "cashless" (mission 14c, WP10). RELECTURE HUMAINE REQUISE (regle 4 du 13/10/2026).
  Source : template.ftl du theme parent keycloak.v2 de Keycloak 26.8.2
    https://raw.githubusercontent.com/keycloak/keycloak/26.8.2/themes/src/main/resources/theme/keycloak.v2/login/template.ftl
    (depot keycloak/keycloak, tag 26.8.2, chemin themes/src/main/resources/theme/keycloak.v2/login/template.ftl)
  Copie le 2026-12-06. Le fichier d'origine est reproduit a l'identique, sauf les modifications ci-dessous.
  Modifications (mise en page seulement) :
    1. ce commentaire d'en-tete ;
    2. dans <body>, ouverture de <div class="cl-split"> puis <aside class="cl-art"> (panneau de marque, textes
       issus des messages cashlessBrandName et cashlessBrandTagline) puis <div class="cl-pane"> ;
    3. avant </body>, fermeture de </div> (cl-pane) et </div> (cl-split).
    4. (correctif du 2026-12-06, conformite COM-01) panneau de marque complet (marque Xaamga, encadres, pied) ;
       dans l'en-tete de la page, la liste deroulante des langues est remplacee par une bascule FR | EN | ES | IT | PT (liens vers
       locale.supported, memes URL que le parent) ; sous le formulaire, sur la seule page "login", le texte
       d'invitation (message cashlessInvitationHint).
    5. (mission 14n, 10/12/2026) marque xaamga Ticket : dans le panneau de marque, le logo (resources/img/xaamga-ticket.png,
       ressource du theme, aucune URL externe) remplace le monogramme et le nom ecrits.
  Aucune autre ligne n'est changee : messages (message.summary), <#nested "form">, <#nested "info">,
  <#nested "socialProviders">, selecteur de langue, lien "Essayer une autre methode", attributs lang et dir,
  feuilles et scripts du parent (y compris ses <script type="module"> et son importmap) sont ceux du parent.
  Le theme n'ajoute aucun <script> ni aucune URL.
-->
<#import "field.ftl" as field>
<#import "footer.ftl" as loginFooter>
<#import "theme-resources.ftl" as themeResourceTags>
<#macro username>
  <#assign label>
    <#if !realm.loginWithEmailAllowed>${msg("username")}<#elseif !realm.registrationEmailAsUsername>${msg("usernameOrEmail")}<#else>${msg("email")}</#if>
  </#assign>
  <@field.group name="username" label=label>
    <div class="${properties.kcInputGroup}">
      <div class="${properties.kcInputGroupItemClass} ${properties.kcFill}">
        <span class="${properties.kcInputClass} ${properties.kcFormReadOnlyClass}">
          <input id="kc-attempted-username" value="${auth.attemptedUsername}" readonly>
        </span>
      </div>
      <div class="${properties.kcInputGroupItemClass}">
        <button id="reset-login" class="${properties.kcFormPasswordVisibilityButtonClass} kc-login-tooltip" type="button" 
              aria-label="${msg('restartLoginTooltip')}" onclick="location.href='${url.loginRestartFlowUrl}'">
            <i class="fa-sync-alt fas" aria-hidden="true"></i>
            <span class="kc-tooltip-text">${msg("restartLoginTooltip")}</span>
        </button>
      </div>
    </div>
  </@field.group>
</#macro>

<#macro registrationLayout bodyClass="" displayInfo=false displayMessage=true displayRequiredFields=false>
<!DOCTYPE html>
<html class="${properties.kcHtmlClass!}" lang="${lang}"<#if realm.internationalizationEnabled> dir="${(locale.rtl)?then('rtl','ltr')}"</#if>>

<head>
    <meta charset="utf-8">
    <meta http-equiv="Content-Type" content="text/html; charset=UTF-8" />
    <meta name="color-scheme" content="light${darkMode?then(' dark', '')}">
    <meta name="viewport" content="width=device-width, initial-scale=1">

    <#if properties.meta?has_content>
        <#list properties.meta?split(' ') as meta>
            <meta name="${meta?split('==')[0]}" content="${meta?split('==')[1]}"/>
        </#list>
    </#if>
    <title>${title!}</title>
    <#if themeResources?? && themeResources.favicons?has_content>
        <@themeResourceTags.renderFavicons themeResources.favicons url.resourcesPath />
    <#else>
        <link rel="icon" href="${url.resourcesPath}/img/favicon.ico" />
    </#if>
    <#if themeResources?? && themeResources.stylesCommon?has_content>
        <@themeResourceTags.renderStyles themeResources.stylesCommon url.resourcesCommonPath />
    <#elseif properties.stylesCommon?has_content>
        <#list properties.stylesCommon?split(' ') as style>
            <link href="${url.resourcesCommonPath}/${style}" rel="stylesheet" />
        </#list>
    </#if>
    <#if themeResources?? && themeResources.styles?has_content>
        <@themeResourceTags.renderStyles themeResources.styles url.resourcesPath />
    <#elseif properties.styles?has_content>
        <#list properties.styles?split(' ') as style>
            <link href="${url.resourcesPath}/${style}" rel="stylesheet" />
        </#list>
    </#if>
    <script type="importmap">
        {
            "imports": {
                "rfc4648": "${url.resourcesCommonPath}/vendor/rfc4648/rfc4648.js"
            }
        }
    </script>
    <#if darkMode>
      <script type="module" async blocking="render">
          <#outputformat "JavaScript">
          const DARK_MODE_CLASS = ${properties.kcDarkModeClass?c};
          const mediaQuery = window.matchMedia("(prefers-color-scheme: dark)");

          updateDarkMode(mediaQuery.matches);
          mediaQuery.addEventListener("change", (event) => updateDarkMode(event.matches));

          function updateDarkMode(isEnabled) {
            const { classList } = document.documentElement;

            if (isEnabled) {
              classList.add(DARK_MODE_CLASS);
            } else {
              classList.remove(DARK_MODE_CLASS);
            }
          }
          </#outputformat>
      </script>
    </#if>
    <#if themeResources?? && themeResources.scripts?has_content>
        <@themeResourceTags.renderScripts themeResources.scripts url.resourcesPath "text/javascript" />
    <#elseif properties.scripts?has_content>
        <#list properties.scripts?split(' ') as script>
            <script src="${url.resourcesPath}/${script}" type="text/javascript"></script>
        </#list>
    </#if>
    <#if scripts??>
        <#list scripts as script>
            <script src="${script}" type="text/javascript"></script>
        </#list>
    </#if>
    <script type="module" src="${url.resourcesPath}/js/passwordVisibility.js"></script>
    <script type="module">
        <#outputformat "JavaScript">
        import { startSessionPolling } from ${(url.resourcesPath + "/js/authChecker.js")?c};

        startSessionPolling(
            ${url.ssoLoginInOtherTabsUrl?c}
        );
        </#outputformat>
    </script>
    <script type="module">
        document.addEventListener("click", (event) => {
            const link = event.target.closest("a[data-once-link]");

            if (!link) {
                return;
            }

            if (link.getAttribute("aria-disabled") === "true") {
                event.preventDefault();
                return;
            }

            const { disabledClass } = link.dataset;

            if (disabledClass) {
                link.classList.add(...disabledClass.trim().split(/\s+/));
            }

            link.setAttribute("role", "link");
            link.setAttribute("aria-disabled", "true");
        });
    </script>
    <#if authenticationSession??>
        <script type="module">
             <#outputformat "JavaScript">
            import { checkAuthSession } from ${(url.resourcesPath + "/js/authChecker.js")?c};

            checkAuthSession(
                ${authenticationSession.authSessionIdHash?c}
            );
            </#outputformat>
        </script>
    </#if>
    <script>
      // Workaround for https://bugzilla.mozilla.org/show_bug.cgi?id=1404468
      const isFirefox = true;
    </script>
</head>

<body id="keycloak-bg" class="${properties.kcBodyClass!}" data-page-id="login-${pageId}">
<div class="cl-split">
<aside class="cl-art">
  <div class="cl-brand"><span class="cl-logo"><img src="${url.resourcesPath}/img/xaamga-ticket.png" alt="${msg("cashlessBrandName")}" width="400" height="106"></span></div>
  <div class="cl-art-body">
    <p class="cl-art-title">${msg("cashlessBrandTagline")}</p>
    <p class="cl-art-text">${msg("cashlessBrandText")}</p>
    <div class="cl-art-stats">
      <div class="cl-stat"><strong>${msg("cashlessStat1Value")}</strong><span>${msg("cashlessStat1Label")}</span></div>
      <div class="cl-stat"><strong>${msg("cashlessStat2Value")}</strong><span>${msg("cashlessStat2Label")}</span></div>
    </div>
  </div>
  <p class="cl-art-foot">${msg("cashlessBrandFooter")}</p>
</aside>
<div class="cl-pane">
<div class="${properties.kcLogin!}">
  <div class="${properties.kcLoginContainer!}">
    <header id="kc-header" class="pf-v5-c-login__header">
      <div id="kc-header-wrapper"
              class="pf-v5-c-brand">${kcSanitize(msg("loginTitleHtml",(realm.displayNameHtml!'')))?no_esc}</div>
    </header>
    <main class="${properties.kcLoginMain!}">
      <div class="${properties.kcLoginMainHeader!}">
        <h1 class="${properties.kcLoginMainTitle!}" id="kc-page-title"><#nested "header"></h1>
        <#if realm.internationalizationEnabled  && locale.supported?size gt 1>
        <#-- Demande du porteur du 10/12/2026 (reprise de l'essai du 09/12) : liste deroulante sans script (details/summary), un drapeau par langue. -->
        <#assign clFlags = {"fr": "🇫🇷", "en": "🇬🇧", "es": "🇪🇸", "it": "🇮🇹", "pt": "🇵🇹"}>
        <#assign clOrder = ["fr", "en", "es", "it", "pt"]>
        <#assign clLangs = []>
        <#list clOrder as tag><#list locale.supported as l><#if l.languageTag == tag><#assign clLangs = clLangs + [l]></#if></#list></#list>
        <#list locale.supported as l><#if !clOrder?seq_contains(l.languageTag)><#assign clLangs = clLangs + [l]></#if></#list>
        <details class="${properties.kcLoginMainHeaderUtilities!} cl-lang">
          <summary class="cl-lang-current" aria-label="${msg("languages")}">
            <#list clLangs as l><#if l.languageTag == locale.currentLanguageTag><span aria-hidden="true">${clFlags[l.languageTag?keep_before("-")]!"🌐"}</span> ${l.label}</#if></#list>
          </summary>
          <ul class="cl-lang-menu" role="list">
          <#list clLangs as l>
            <li><a href="${l.url}" lang="${l.languageTag}"
               class="cl-lang-item<#if l.languageTag == locale.currentLanguageTag> cl-lang-selected</#if>"<#if l.languageTag == locale.currentLanguageTag> aria-current="true"</#if>><span aria-hidden="true">${clFlags[l.languageTag?keep_before("-")]!"🌐"}</span> ${l.label}</a></li>
          </#list>
          </ul>
        </details>
        </#if>
      </div>
      <div class="${properties.kcLoginMainBody!}">
        <#if !(auth?has_content && auth.showUsername() && !auth.showResetCredentials())>
            <#if displayRequiredFields>
                <div class="${properties.kcContentWrapperClass!}">
                    <div class="${properties.kcLabelWrapperClass!} subtitle">
                        <span class="${properties.kcInputHelperTextItemTextClass!}">
                          <span class="${properties.kcInputRequiredClass!}">*</span> ${msg("requiredFields")}
                        </span>
                    </div>
                </div>
            </#if>
        <#else>
            <#if displayRequiredFields>
                <div class="${properties.kcContentWrapperClass!}">
                    <div class="${properties.kcLabelWrapperClass!} subtitle">
                        <span class="${properties.kcInputHelperTextItemTextClass!}">
                          <span class="${properties.kcInputRequiredClass!}">*</span> ${msg("requiredFields")}
                        </span>
                    </div>
                    <div class="${properties.kcFormClass} ${properties.kcContentWrapperClass}">
                        <#nested "show-username">
                        <@username />
                    </div>
                </div>
            <#else>
                <div class="${properties.kcFormClass} ${properties.kcContentWrapperClass}">
                  <#nested "show-username">
                  <@username />
                </div>
            </#if>
        </#if>

        <#-- App-initiated actions should not see warning messages about the need to complete the action -->
        <#-- during login.                                                                               -->
        <#if displayMessage && message?has_content && (message.type != 'warning' || !isAppInitiatedAction??)>
            <div class="${properties.kcAlertClass!} pf-m-${(message.type = 'error')?then('danger', message.type)}">
                <div class="${properties.kcAlertIconClass!}">
                    <#if message.type = 'success'><span class="${properties.kcFeedbackSuccessIcon!}"></span></#if>
                    <#if message.type = 'warning'><span class="${properties.kcFeedbackWarningIcon!}"></span></#if>
                    <#if message.type = 'error'><span class="${properties.kcFeedbackErrorIcon!}"></span></#if>
                    <#if message.type = 'info'><span class="${properties.kcFeedbackInfoIcon!}"></span></#if>
                </div>
                <span class="${properties.kcAlertTitleClass!} kc-feedback-text">${message.summary}</span>
            </div>
        </#if>

        <#nested "form">

        <#if pageId?? && pageId == "login">
            <p class="cl-hint">${msg("cashlessInvitationHint")}</p>
        </#if>

        <#if auth?has_content && auth.showTryAnotherWayLink()>
          <form id="kc-select-try-another-way-form" action="${url.loginAction}" method="post" novalidate="novalidate">
              <input type="hidden" name="tryAnotherWay" value="on"/>
              <a id="try-another-way" href="javascript:document.forms['kc-select-try-another-way-form'].requestSubmit()"
                  class="${properties.kcButtonSecondaryClass} ${properties.kcButtonBlockClass} ${properties.kcMarginTopClass}">
                    ${msg("doTryAnotherWay")}
              </a>
          </form>
        </#if>

        <#if switchOrganizationEnabled?? && switchOrganizationEnabled>
          <form id="kc-switch-organization-form" action="${url.loginAction}" method="post" novalidate="novalidate">
              <input type="hidden" name="switchOrganization" value="true"/>
              <a id="switch-organization" href="javascript:document.forms['kc-switch-organization-form'].requestSubmit()"
                  class="${properties.kcButtonSecondaryClass} ${properties.kcButtonBlockClass} ${properties.kcMarginTopClass}">
                    ${msg("doSwitchOrganization")}
              </a>
          </form>
        </#if>

          <div class="${properties.kcLoginMainFooter!}">
              <#nested "socialProviders">

              <#if displayInfo>
                  <div id="kc-info" class="${properties.kcLoginMainFooterBand!} ${properties.kcFormClass}">
                      <div id="kc-info-wrapper" class="${properties.kcLoginMainFooterBandItem!}">
                          <#nested "info">
                      </div>
                  </div>
              </#if>
          </div>
      </div>

        <div class="${properties.kcLoginMainFooter!}">
            <@loginFooter.content/>
        </div>
    </main>
  </div>
</div>
</div>
</div>
</body>
</html>
</#macro>
