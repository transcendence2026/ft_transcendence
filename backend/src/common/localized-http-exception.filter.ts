import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
} from '@nestjs/common';
import { BaseWsExceptionFilter } from '@nestjs/websockets/exceptions/base-ws-exception-filter.js';
import { WsException } from '@nestjs/websockets/errors/ws-exception.js';

export type SupportedLanguage = 'en' | 'es' | 'fr';
type Language = SupportedLanguage;
const translations: Record<Exclude<Language, 'en'>, Record<string, string>> = {
  es: {
    '42 accounts must sign in using the 42 OAuth button': 'Las cuentas de 42 deben iniciar sesión con el botón de 42 OAuth.',
    'A comment cannot be blank': 'El comentario no puede estar vacío.',
    'A friendship request already exists': 'Ya existe una solicitud de amistad.',
    'Access Denied': 'Acceso denegado.',
    'The AI chat request timed out': 'La solicitud al chat de IA agotó el tiempo de espera.',
    'The AI provider URL is invalid': 'La URL del proveedor de IA no es válida.',
    'The AI provider URL is not configured': 'La URL del proveedor de IA no está configurada.',
    'The AI provider requested a menu lookup despite receiving the database result': 'El proveedor de IA solicitó una búsqueda del menú aunque ya había recibido los resultados de la base de datos.',
    'The AI provider requested too many menu lookups': 'El proveedor de IA solicitó demasiadas búsquedas del menú.',
    'The AI provider requested an unsupported menu tool': 'El proveedor de IA solicitó una herramienta de menú no compatible.',
    'The AI provider response did not contain a user-facing reply': 'La respuesta del proveedor de IA no contenía una respuesta para el usuario.',
    'The AI provider returned an invalid menu result limit': 'El proveedor de IA devolvió un límite de resultados del menú no válido.',
    'The AI provider returned an invalid menu search': 'El proveedor de IA devolvió una búsqueda del menú no válida.',
    'The AI provider returned an invalid response': 'El proveedor de IA devolvió una respuesta no válida.',
    'The AI provider returned invalid menu tool arguments': 'El proveedor de IA devolvió argumentos no válidos para la herramienta del menú.',
    'The AI provider returned unsupported menu tool arguments': 'El proveedor de IA devolvió argumentos no compatibles para la herramienta del menú.',
    'The authentication database is not ready. Run the database schema setup first.': 'La base de datos de autenticación no está lista. Primero configura el esquema de la base de datos.',
    'Unable to reach the AI provider': 'No se pudo conectar con el proveedor de IA.',
    'Admins cannot demote themselves': 'Los administradores no pueden quitarse sus propios permisos.',
    'Cannot archive a conversation with yourself': 'No puedes archivar una conversación contigo mismo.',
    'Cannot delete another admin account': 'No puedes eliminar la cuenta de otro administrador.',
    'Cannot message a blocked user': 'No puedes enviar mensajes a un usuario bloqueado.',
    'Cannot message yourself': 'No puedes enviarte mensajes a ti mismo.',
    'Email already registered': 'El correo electrónico ya está registrado.',
    'Email is too long': 'El correo electrónico es demasiado largo.',
    'Each image URL must be a local upload path or an HTTP(S) URL': 'Cada URL de imagen debe ser una ruta de carga local o una URL HTTP(S).',
    'Friendship not found': 'No se encontró la amistad.',
    'Friendship request not found': 'No se encontró la solicitud de amistad.',
    'Insufficient role permissions': 'No tienes permisos suficientes para este rol.',
    'Invalid 2FA code': 'El código de autenticación en dos pasos no es válido.',
    'Invalid 2FA code format': 'El formato del código de autenticación en dos pasos no es válido.',
    'Invalid credentials': 'Las credenciales no son válidas.',
    'Invalid cursor': 'El cursor no es válido.',
    'Invalid email address': 'La dirección de correo electrónico no es válida.',
    'Invalid email address format': 'El formato de la dirección de correo electrónico no es válido.',
    'Invalid or expired refresh token': 'El token de actualización no es válido o ha caducado.',
    'Invalid token': 'El token no es válido.',
    'Invalid verification code': 'El código de verificación no es válido.',
    'Internal server error': 'Error interno del servidor.',
    'Minimum preferred price cannot exceed maximum preferred price': 'El precio mínimo preferido no puede superar el precio máximo.',
    'No 2FA secret configured for this user': 'No se ha configurado un secreto de autenticación en dos pasos para este usuario.',
    'No 2FA secret has been configured previously': 'No se había configurado previamente un secreto de autenticación en dos pasos.',
    'You cannot add yourself': 'No puedes enviarte una solicitud de amistad.',
    'You cannot block yourself': 'No puedes bloquearte a ti mismo.',
    'Only admins can change roles': 'Solo los administradores pueden cambiar los roles.',
    'Only the receiver can accept this request': 'Solo quien recibe la solicitud puede aceptarla.',
    'Only the receiver can reject this request': 'Solo quien recibe la solicitud puede rechazarla.',
    'Only the sender can cancel this request': 'Solo quien envía la solicitud puede cancelarla.',
    'Only real JPEG and PNG images are allowed': 'Solo se permiten imágenes JPEG y PNG válidas.',
    'Password cannot be empty': 'La contraseña no puede estar vacía.',
    'Password cannot exceed 64 characters': 'La contraseña no puede superar los 64 caracteres.',
    'Password is too long': 'La contraseña es demasiado larga.',
    'Password must be a string': 'La contraseña debe ser texto.',
    'Password must be at least 8 characters long': 'La contraseña debe tener al menos 8 caracteres.',
    'Password must contain at least one uppercase letter, one lowercase letter, and one number or symbol': 'La contraseña debe incluir al menos una mayúscula, una minúscula y un número o símbolo.',
    'Post image not found': 'No se encontró la imagen de la publicación.',
    'Post not found': 'No se encontró la publicación.',
    'Restaurant not found': 'No se encontró el restaurante.',
    'Refresh token missing': 'Falta el token de actualización.',
    'Review not found': 'No se encontró la reseña.',
    'The image URL must be a local upload path or an HTTP(S) URL': 'La URL de la imagen debe ser una ruta de carga local o una URL HTTP(S).',
    'The last chat message must be from the user': 'El último mensaje del chat debe ser del usuario.',
    'Token missing': 'Falta el token.',
    'This request is no longer pending': 'Esta solicitud ya no está pendiente.',
    'Username already taken': 'El nombre de usuario ya está en uso.',
    'Username can only contain letters, numbers, underscores, and hyphens': 'El nombre de usuario solo puede contener letras, números, guiones bajos y guiones.',
    'Username cannot exceed 20 characters': 'El nombre de usuario no puede superar los 20 caracteres.',
    'Username must be a string': 'El nombre de usuario debe ser texto.',
    'Username must be at least 3 characters long': 'El nombre de usuario debe tener al menos 3 caracteres.',
    'User ID is required': 'Se requiere el ID del usuario.',
    'User is already blocked': 'El usuario ya está bloqueado.',
    'User not authenticated': 'El usuario no está autenticado.',
    'User not found': 'No se encontró el usuario.',
    'User to block not found': 'No se encontró el usuario que se quiere bloquear.',
    'You are already friends': 'Ya sois amigos.',
    'You cannot delete your own account via admin API': 'No puedes eliminar tu propia cuenta mediante la API de administración.',
    'You cannot view comments on this post': 'No puedes ver los comentarios de esta publicación.',
    'You have already reviewed this dish': 'Ya has reseñado este plato.',
    'You need to attach an image file': 'Debes adjuntar un archivo de imagen.',
    'You must provide the avatarUrl property': 'Debes proporcionar la propiedad avatarUrl.',
    'You can only delete your own posts': 'Solo puedes eliminar tus propias publicaciones.',
    'You can only edit your own posts': 'Solo puedes editar tus propias publicaciones.',
    'You can only edit your own reviews': 'Solo puedes editar tus propias reseñas.',
    'Block relationship does not exist': 'La relación de bloqueo no existe.',
    'Dish not found': 'No se encontró el plato.',
    '2FA is not enabled for this user': 'La autenticación en dos pasos no está activada para este usuario.',
  },
  fr: {
    '42 accounts must sign in using the 42 OAuth button': 'Les comptes 42 doivent se connecter avec le bouton 42 OAuth.',
    'A comment cannot be blank': 'Le commentaire ne peut pas être vide.',
    'A friendship request already exists': 'Une demande d’amitié existe déjà.',
    'Access Denied': 'Accès refusé.',
    'The AI chat request timed out': 'La requête du chat IA a expiré.',
    'The AI provider URL is invalid': 'L’URL du fournisseur d’IA est invalide.',
    'The AI provider URL is not configured': 'L’URL du fournisseur d’IA n’est pas configurée.',
    'The AI provider requested a menu lookup despite receiving the database result': 'Le fournisseur d’IA a demandé une recherche de menu malgré la réception du résultat de la base de données.',
    'The AI provider requested too many menu lookups': 'Le fournisseur d’IA a demandé trop de recherches de menu.',
    'The AI provider requested an unsupported menu tool': 'Le fournisseur d’IA a demandé un outil de menu non pris en charge.',
    'The AI provider response did not contain a user-facing reply': 'La réponse du fournisseur d’IA ne contenait pas de réponse destinée à l’utilisateur.',
    'The AI provider returned an invalid menu result limit': 'Le fournisseur d’IA a renvoyé une limite de résultats de menu invalide.',
    'The AI provider returned an invalid menu search': 'Le fournisseur d’IA a renvoyé une recherche de menu invalide.',
    'The AI provider returned an invalid response': 'Le fournisseur d’IA a renvoyé une réponse invalide.',
    'The AI provider returned invalid menu tool arguments': 'Le fournisseur d’IA a renvoyé des arguments invalides pour l’outil de menu.',
    'The AI provider returned unsupported menu tool arguments': 'Le fournisseur d’IA a renvoyé des arguments non pris en charge pour l’outil de menu.',
    'The authentication database is not ready. Run the database schema setup first.': 'La base de données d’authentification n’est pas prête. Configurez d’abord son schéma.',
    'Unable to reach the AI provider': 'Impossible de joindre le fournisseur d’IA.',
    'Admins cannot demote themselves': 'Les administrateurs ne peuvent pas réduire leurs propres privilèges.',
    'Cannot archive a conversation with yourself': 'Vous ne pouvez pas archiver une conversation avec vous-même.',
    'Cannot delete another admin account': 'Vous ne pouvez pas supprimer le compte d’un autre administrateur.',
    'Cannot message a blocked user': 'Vous ne pouvez pas envoyer de message à un utilisateur bloqué.',
    'Cannot message yourself': 'Vous ne pouvez pas vous envoyer de message.',
    'Email already registered': 'Cette adresse e-mail est déjà enregistrée.',
    'Email is too long': 'L’adresse e-mail est trop longue.',
    'Each image URL must be a local upload path or an HTTP(S) URL': 'Chaque URL d’image doit être un chemin de fichier local ou une URL HTTP(S).',
    'Friendship not found': 'Amitié introuvable.',
    'Friendship request not found': 'Demande d’amitié introuvable.',
    'Insufficient role permissions': 'Vous ne disposez pas des autorisations nécessaires pour ce rôle.',
    'Invalid 2FA code': 'Le code d’authentification à deux facteurs est invalide.',
    'Invalid 2FA code format': 'Le format du code d’authentification à deux facteurs est invalide.',
    'Invalid credentials': 'Identifiants invalides.',
    'Invalid cursor': 'Curseur invalide.',
    'Invalid email address': 'Adresse e-mail invalide.',
    'Invalid email address format': 'Le format de l’adresse e-mail est invalide.',
    'Invalid or expired refresh token': 'Le jeton de renouvellement est invalide ou expiré.',
    'Invalid token': 'Jeton invalide.',
    'Invalid verification code': 'Code de vérification invalide.',
    'Internal server error': 'Erreur interne du serveur.',
    'Minimum preferred price cannot exceed maximum preferred price': 'Le prix minimum préféré ne peut pas dépasser le prix maximum.',
    'No 2FA secret configured for this user': 'Aucun secret d’authentification à deux facteurs n’est configuré pour cet utilisateur.',
    'No 2FA secret has been configured previously': 'Aucun secret d’authentification à deux facteurs n’a été configuré auparavant.',
    'Only admins can change roles': 'Seuls les administrateurs peuvent modifier les rôles.',
    'Only the receiver can accept this request': 'Seul le destinataire peut accepter cette demande.',
    'Only the receiver can reject this request': 'Seul le destinataire peut refuser cette demande.',
    'Only the sender can cancel this request': 'Seul l’expéditeur peut annuler cette demande.',
    'Only real JPEG and PNG images are allowed': 'Seules les images JPEG et PNG valides sont autorisées.',
    'Password cannot be empty': 'Le mot de passe ne peut pas être vide.',
    'Password cannot exceed 64 characters': 'Le mot de passe ne peut pas dépasser 64 caractères.',
    'Password is too long': 'Le mot de passe est trop long.',
    'Password must be a string': 'Le mot de passe doit être du texte.',
    'Password must be at least 8 characters long': 'Le mot de passe doit contenir au moins 8 caractères.',
    'Password must contain at least one uppercase letter, one lowercase letter, and one number or symbol': 'Le mot de passe doit contenir au moins une majuscule, une minuscule et un chiffre ou un symbole.',
    'Post image not found': 'Image de publication introuvable.',
    'Post not found': 'Publication introuvable.',
    'Restaurant not found': 'Restaurant introuvable.',
    'Refresh token missing': 'Jeton de renouvellement manquant.',
    'Review not found': 'Avis introuvable.',
    'The image URL must be a local upload path or an HTTP(S) URL': 'L’URL de l’image doit être un chemin de fichier local ou une URL HTTP(S).',
    'The last chat message must be from the user': 'Le dernier message de la conversation doit provenir de l’utilisateur.',
    'Token missing': 'Jeton manquant.',
    'This request is no longer pending': 'Cette demande n’est plus en attente.',
    'Username already taken': 'Ce nom d’utilisateur est déjà utilisé.',
    'Username can only contain letters, numbers, underscores, and hyphens': 'Le nom d’utilisateur ne peut contenir que des lettres, des chiffres, des tirets bas et des tirets.',
    'Username cannot exceed 20 characters': 'Le nom d’utilisateur ne peut pas dépasser 20 caractères.',
    'Username must be a string': 'Le nom d’utilisateur doit être du texte.',
    'Username must be at least 3 characters long': 'Le nom d’utilisateur doit contenir au moins 3 caractères.',
    'User ID is required': 'L’identifiant utilisateur est obligatoire.',
    'User is already blocked': 'Cet utilisateur est déjà bloqué.',
    'User not authenticated': 'Utilisateur non authentifié.',
    'User not found': 'Utilisateur introuvable.',
    'User to block not found': 'Utilisateur à bloquer introuvable.',
    'You are already friends': 'Vous êtes déjà amis.',
    'You cannot add yourself': 'Vous ne pouvez pas vous envoyer une demande d’amitié.',
    'You cannot block yourself': 'Vous ne pouvez pas vous bloquer vous-même.',
    'You cannot delete your own account via admin API': 'Vous ne pouvez pas supprimer votre propre compte via l’API d’administration.',
    'You cannot view comments on this post': 'Vous ne pouvez pas consulter les commentaires de cette publication.',
    'You have already reviewed this dish': 'Vous avez déjà laissé un avis sur ce plat.',
    'You need to attach an image file': 'Vous devez joindre un fichier image.',
    'You must provide the avatarUrl property': 'La propriété avatarUrl est obligatoire.',
    'You can only delete your own posts': 'Vous ne pouvez supprimer que vos propres publications.',
    'You can only edit your own posts': 'Vous ne pouvez modifier que vos propres publications.',
    'You can only edit your own reviews': 'Vous ne pouvez modifier que vos propres avis.',
    'Block relationship does not exist': 'La relation de blocage n’existe pas.',
    'Dish not found': 'Plat introuvable.',
    '2FA is not enabled for this user': 'L’authentification à deux facteurs n’est pas activée pour cet utilisateur.',
  },
};

const errorLabels: Record<Exclude<Language, 'en'>, Record<string, string>> = {
  es: {
    'Bad Request': 'Solicitud incorrecta',
    Unauthorized: 'No autorizado',
    Forbidden: 'Prohibido',
    'Not Found': 'No encontrado',
    Conflict: 'Conflicto',
    'Unprocessable Entity': 'Entidad no procesable',
    'Too Many Requests': 'Demasiadas solicitudes',
    'Internal Server Error': 'Error interno del servidor',
    'Service Unavailable': 'Servicio no disponible',
    'Bad Gateway': 'Error de pasarela',
    'Gateway Timeout': 'Tiempo de espera de la pasarela agotado',
  },
  fr: {
    'Bad Request': 'Requête incorrecte',
    Unauthorized: 'Non autorisé',
    Forbidden: 'Interdit',
    'Not Found': 'Introuvable',
    Conflict: 'Conflit',
    'Unprocessable Entity': 'Entité non traitable',
    'Too Many Requests': 'Trop de requêtes',
    'Internal Server Error': 'Erreur interne du serveur',
    'Service Unavailable': 'Service indisponible',
    'Bad Gateway': 'Erreur de passerelle',
    'Gateway Timeout': 'Délai d’attente de la passerelle dépassé',
  },
};

function getLanguage(request: {
  headers?: Record<string, string | string[] | undefined>;
  cookies?: Record<string, string | undefined>;
}): Language {
  const header = request.headers?.['accept-language'];
  const headerValues = (Array.isArray(header) ? header.join(',') : header ?? '')
    .split(',')
    .map((value) => value.split(';')[0].trim().toLowerCase().split('-')[0]);
  const cookie = request.cookies?.['tastesync-language']?.toLowerCase().split('-')[0];

  for (const candidate of [...headerValues, cookie]) {
    if (candidate === 'es' || candidate === 'fr' || candidate === 'en') {
      return candidate;
    }
  }

  return 'en';
}

function localizeMessage(message: string, language: Language): string {
  if (language === 'en') {
    return message;
  }

  const statusLabel = errorLabels[language][message];
  if (statusLabel) {
    return statusLabel;
  }

  const exactTranslation = translations[language][message];
  if (exactTranslation) {
    return exactTranslation;
  }

  const minLength = message.match(/^(.+) must be longer than or equal to (\d+) characters$/);
  if (minLength) {
    return language === 'es'
      ? `${minLength[1]} debe tener al menos ${minLength[2]} caracteres.`
      : `${minLength[1]} doit contenir au moins ${minLength[2]} caractères.`;
  }

  const maxLength = message.match(/^(.+) must be shorter than or equal to (\d+) characters$/);
  if (maxLength) {
    return language === 'es'
      ? `${maxLength[1]} no puede superar los ${maxLength[2]} caracteres.`
      : `${maxLength[1]} ne peut pas dépasser ${maxLength[2]} caractères.`;
  }

  const genericValidation = message.match(/^(.+) (must be a string|must be an integer number|must be a boolean value|must be an array|should not be empty|must not be empty|should not exist|must be an email)$/);
  if (genericValidation) {
    const [, property, rule] = genericValidation;
    const translatedRule: Record<string, Record<string, string>> = {
      es: {
        'must be a string': 'debe ser texto',
        'must be an integer number': 'debe ser un número entero',
        'must be a boolean value': 'debe ser un valor booleano',
        'must be an array': 'debe ser una lista',
        'should not be empty': 'no debe estar vacío',
        'must not be empty': 'no debe estar vacío',
        'should not exist': 'no debe proporcionarse',
        'must be an email': 'debe ser un correo electrónico',
      },
      fr: {
        'must be a string': 'doit être du texte',
        'must be an integer number': 'doit être un nombre entier',
        'must be a boolean value': 'doit être une valeur booléenne',
        'must be an array': 'doit être une liste',
        'should not be empty': 'ne doit pas être vide',
        'must not be empty': 'ne doit pas être vide',
        'should not exist': 'ne doit pas être fourni',
        'must be an email': 'doit être une adresse e-mail',
      },
    };
    return `${property} ${translatedRule[language][rule]}.`;
  }

  const invalidFormat = message.match(/^(.+) must match .+ regular expression$/);
  if (invalidFormat) {
    return language === 'es'
      ? `${invalidFormat[1]} tiene un formato no válido.`
      : `${invalidFormat[1]} a un format invalide.`;
  }

  const email = message.match(/^(.+) must be a valid email address$/);
  if (email) {
    return language === 'es'
      ? `${email[1]} debe ser una dirección de correo electrónico válida.`
      : `${email[1]} doit être une adresse e-mail valide.`;
  }

  const choice = message.match(/^(.+) must be one of the following values: (.+)$/);
  if (choice) {
    return language === 'es'
      ? `${choice[1]} debe ser uno de los siguientes valores: ${choice[2]}.`
      : `${choice[1]} doit être l’une des valeurs suivantes : ${choice[2]}.`;
  }

  const providerStatus = message.match(/^The AI provider returned HTTP (\d+)$/);
  if (providerStatus) {
    return language === 'es'
      ? `El proveedor de IA devolvió el estado HTTP ${providerStatus[1]}.`
      : `Le fournisseur d’IA a renvoyé le statut HTTP ${providerStatus[1]}.`;
  }

  const numberConstraint = message.match(
    /^(.+) must be a number conforming to the specified constraints$/,
  );
  if (numberConstraint) {
    return language === 'es'
      ? `${numberConstraint[1]} debe ser un número válido.`
      : `${numberConstraint[1]} doit être un nombre valide.`;
  }

  const enumConstraint = message.match(/^(.+) must be a valid enum value$/);
  if (enumConstraint) {
    return language === 'es'
      ? `${enumConstraint[1]} debe ser un valor permitido.`
      : `${enumConstraint[1]} doit être une valeur autorisée.`;
  }

  const eachValueFormat = message.match(/^each value in (.+) must match .+ regular expression$/);
  if (eachValueFormat) {
    return language === 'es'
      ? `Cada elemento de ${eachValueFormat[1]} tiene un formato no válido.`
      : `Chaque élément de ${eachValueFormat[1]} a un format invalide.`;
  }

  return message;
}

export function localizeBackendMessage(
  message: string,
  language: SupportedLanguage = 'en',
): string {
  return localizeMessage(message, language);
}

function localizeResponse(response: string | object, language: Language, status: number): unknown {
  if (typeof response === 'string') {
    const label = (HttpStatus[status] ?? 'Error')
      .split('_')
      .map((word) => word[0] + word.slice(1).toLowerCase())
      .join(' ');
    const translatedLabel =
      language === 'en' ? label : errorLabels[language][label] ?? label;
    return {
      statusCode: status,
      message: localizeMessage(response, language),
      error: translatedLabel,
    };
  }

  if (!response || typeof response !== 'object' || Array.isArray(response)) {
    return response;
  }

  const body = { ...response } as Record<string, unknown>;
  const message = body.message;
  if (typeof message === 'string') {
    body.message = localizeMessage(message, language);
  } else if (Array.isArray(message)) {
    body.message = message.map((entry) =>
      typeof entry === 'string' ? localizeMessage(entry, language) : entry,
    );
  }

  if (typeof body.error === 'string' && language !== 'en') {
    body.error = errorLabels[language][body.error] ?? body.error;
  }

  return body;
}

@Catch(HttpException)
export class LocalizedHttpExceptionFilter
  extends BaseWsExceptionFilter
  implements ExceptionFilter<HttpException>
{
  catch(exception: HttpException, host: ArgumentsHost): void {
    if (host.getType() === 'ws') {
      const client = host.switchToWs().getClient<{ language?: SupportedLanguage }>();
      super.catch(
        new WsException(
          localizeBackendMessage('Internal server error', client?.language ?? 'en'),
        ),
        host,
      );
      return;
    }

    const context = host.switchToHttp();
    const request = context.getRequest<{
      headers?: Record<string, string | string[] | undefined>;
      cookies?: Record<string, string | undefined>;
    }>();
    const response = context.getResponse<{
      status: (code: number) => { json: (body: unknown) => void };
    }>();
    const status = exception.getStatus();

    response
      .status(status)
      .json(localizeResponse(exception.getResponse(), getLanguage(request), status));
  }
}
