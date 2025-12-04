<?php
header("Content-Type: application/json; charset=UTF-8");
header("Access-Control-Allow-Origin: *");
header("Access-Control-Allow-Methods: GET, OPTIONS");
header("Access-Control-Allow-Headers: Content-Type, Access-Control-Allow-Headers, Authorization, X-Requested-With");

include_once '../config/database.php';

if ($_SERVER['REQUEST_METHOD'] == 'OPTIONS') {
    exit(0);
}

$database = new Database();
$db = $database->getConnection();

try {
    // 获取所有选手信息
    $query = "SELECT * FROM competitors ORDER BY id";
    $stmt = $db->prepare($query);
    $stmt->execute();
    
    $competitors = $stmt->fetchAll(PDO::FETCH_ASSOC);
    
    echo json_encode(array(
        "success" => true,
        "competitors" => $competitors
    ));
} catch (Exception $e) {
    echo json_encode(array(
        "success" => false,
        "message" => "服务器错误: " . $e->getMessage()
    ));
}
?>